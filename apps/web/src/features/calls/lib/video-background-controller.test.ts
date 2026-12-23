import { describe, expect, it, vi } from 'vitest'
import type { CallVideoBackgroundPreference } from '@agencyos/types'
import { createVideoBackgroundController } from './video-background-controller'

const none = { version: 1, mode: 'none' } as const
const soft = { version: 1, mode: 'blur', blurRadius: 12 } as const
const max = { version: 1, mode: 'blur', blurRadius: 36 } as const

describe('video background controller', () => {
  it('applies a choice before committing it', async () => {
    const events: string[] = []
    const controller = createVideoBackgroundController({
      getCurrent: () => none,
      apply: async () => {
        events.push('apply')
        return { status: 'enabled' }
      },
      commit: () => events.push('commit'),
      persist: async () => {
        events.push('persist')
      },
    })

    await expect(controller.select(soft, true)).resolves.toEqual({ status: 'active' })
    expect(events).toEqual(['apply', 'commit', 'persist'])
  })

  it('keeps the previous selection when a failed change rolls back successfully', async () => {
    const current = { version: 1, mode: 'blur', blurRadius: 24 } as const
    const commit = vi.fn()
    const apply = vi
      .fn()
      .mockResolvedValueOnce({ status: 'failed' })
      .mockResolvedValueOnce({ status: 'enabled' })
    const controller = createVideoBackgroundController({
      getCurrent: () => current,
      apply,
      commit,
      persist: vi.fn(),
    })

    await expect(controller.select(max, true)).resolves.toEqual({ status: 'failed' })
    expect(apply).toHaveBeenNthCalledWith(2, current)
    expect(commit).not.toHaveBeenCalled()
  })

  it('resets to none when both selection and rollback fail', async () => {
    const commit = vi.fn()
    const persist = vi.fn(async () => undefined)
    const controller = createVideoBackgroundController({
      getCurrent: () => soft,
      apply: vi.fn(async () => ({ status: 'failed' })),
      commit,
      persist,
    })

    await expect(controller.select(max, true)).resolves.toEqual({ status: 'failed-reset' })
    expect(commit).toHaveBeenCalledWith(none)
    expect(persist).toHaveBeenCalledWith(none)
  })

  it('stores a camera-off choice as pending without touching media', async () => {
    const apply = vi.fn()
    const commit = vi.fn()
    const persist = vi.fn(async () => undefined)
    const controller = createVideoBackgroundController({
      getCurrent: () => none,
      apply,
      commit,
      persist,
    })

    await expect(controller.select(soft, false)).resolves.toEqual({ status: 'pending' })
    expect(apply).not.toHaveBeenCalled()
    expect(commit).toHaveBeenCalledWith(soft)
    expect(persist).toHaveBeenCalledWith(soft)
  })

  it('keeps a working local selection when account persistence fails', async () => {
    const commit = vi.fn()
    const controller = createVideoBackgroundController({
      getCurrent: () => none,
      apply: async () => ({ status: 'enabled' }),
      commit,
      persist: async () => {
        throw new Error('offline')
      },
    })

    await expect(controller.select(soft, true)).resolves.toEqual({
      status: 'active-local-only',
    })
    expect(commit).toHaveBeenCalledWith(soft)
  })

  it('does not commit an unsupported selection', async () => {
    const commit = vi.fn()
    const persist = vi.fn()
    const controller = createVideoBackgroundController({
      getCurrent: () => none,
      apply: async () => ({ status: 'unsupported' }),
      commit,
      persist,
    })

    await expect(controller.select(soft, true)).resolves.toEqual({ status: 'unsupported' })
    expect(commit).not.toHaveBeenCalled()
    expect(persist).not.toHaveBeenCalled()
  })

  it('commits only the latest selection when an older apply completes late', async () => {
    let finishFirst: ((result: { status: 'enabled' }) => void) | undefined
    const first = new Promise<{ status: 'enabled' }>((resolve) => {
      finishFirst = resolve
    })
    const apply = vi
      .fn<(preference: CallVideoBackgroundPreference) => Promise<{ status: 'enabled' }>>()
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce({ status: 'enabled' })
    const commit = vi.fn()
    const persist = vi.fn(async () => undefined)
    const controller = createVideoBackgroundController({
      getCurrent: () => none,
      apply,
      commit,
      persist,
    })

    const softResult = controller.select(soft, true)
    await vi.waitFor(() => expect(apply).toHaveBeenCalledOnce())
    const maxResult = controller.select(max, true)
    finishFirst?.({ status: 'enabled' })

    await expect(softResult).resolves.toEqual({ status: 'superseded' })
    await expect(maxResult).resolves.toEqual({ status: 'active' })
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit).toHaveBeenCalledWith(max)
    expect(persist).toHaveBeenCalledTimes(1)
    expect(persist).toHaveBeenCalledWith(max)
  })

  it('resets an unsupported saved preference during camera restore', async () => {
    const commit = vi.fn()
    const persist = vi.fn(async () => undefined)
    const controller = createVideoBackgroundController({
      getCurrent: () => soft,
      apply: async () => ({ status: 'unsupported' }),
      commit,
      persist,
    })

    await expect(controller.restoreSaved()).resolves.toEqual({ status: 'unsupported' })
    expect(commit).toHaveBeenCalledWith(none)
    expect(persist).toHaveBeenCalledWith(none)
  })
})
