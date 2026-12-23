import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { requestWebsiteRebuild, resetWebsiteRebuildState } from './website-rebuild'

vi.mock('./logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

const HOOK = 'https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/test'

describe('requestWebsiteRebuild', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetWebsiteRebuildState()
    process.env.WEBSITE_DEPLOY_HOOK_URL = HOOK
    process.env.WEBSITE_DEPLOY_HOOK_DEBOUNCE_MS = '1000'
    process.env.WEBSITE_DEPLOY_HOOK_MAX_WAIT_MS = '5000'
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }))
  })

  afterEach(() => {
    resetWebsiteRebuildState()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    delete process.env.WEBSITE_DEPLOY_HOOK_URL
    delete process.env.WEBSITE_DEPLOY_HOOK_DEBOUNCE_MS
    delete process.env.WEBSITE_DEPLOY_HOOK_MAX_WAIT_MS
  })

  it('does nothing when no deploy hook is configured', async () => {
    delete process.env.WEBSITE_DEPLOY_HOOK_URL

    requestWebsiteRebuild('portfolio:publish:a')
    await vi.advanceTimersByTimeAsync(10_000)

    expect(fetch).not.toHaveBeenCalled()
  })

  it('posts to the hook once the burst settles', async () => {
    requestWebsiteRebuild('portfolio:publish:a')

    await vi.advanceTimersByTimeAsync(999)
    expect(fetch).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(HOOK, expect.objectContaining({ method: 'POST' }))
  })

  it('coalesces a burst of edits into a single build', async () => {
    requestWebsiteRebuild('portfolio:publish:a')
    await vi.advanceTimersByTimeAsync(500)
    requestWebsiteRebuild('portfolio:publish:b')
    await vi.advanceTimersByTimeAsync(500)
    requestWebsiteRebuild('portfolio:reorder')

    await vi.advanceTimersByTimeAsync(1000)

    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('still fires once the max wait elapses during continuous editing', async () => {
    requestWebsiteRebuild('portfolio:publish:a')
    // Keep nudging the debounce just short of firing.
    for (let i = 0; i < 10; i += 1) {
      await vi.advanceTimersByTimeAsync(900)
      requestWebsiteRebuild(`portfolio:update:${i}`)
    }

    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('starts a fresh batch after one has been sent', async () => {
    requestWebsiteRebuild('portfolio:publish:a')
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetch).toHaveBeenCalledTimes(1)

    requestWebsiteRebuild('portfolio:publish:b')
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('swallows a failing hook so the caller is unaffected', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))

    requestWebsiteRebuild('portfolio:publish:a')

    await expect(vi.advanceTimersByTimeAsync(1000)).resolves.not.toThrow()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('swallows a non-2xx response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }))

    requestWebsiteRebuild('portfolio:publish:a')

    await expect(vi.advanceTimersByTimeAsync(1000)).resolves.not.toThrow()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
