import { describe, expect, it, vi } from 'vitest'
import { hydrateVideoBackgroundPreference } from './video-background-hydration'

describe('video background hydration', () => {
  it('uses the account preference over the local fallback', async () => {
    const commit = vi.fn()

    await hydrateVideoBackgroundPreference({
      load: async () => ({ version: 1, mode: 'blur', blurRadius: 36 }),
      getLocal: () => ({ version: 1, mode: 'blur', blurRadius: 24 }),
      commit,
    })

    expect(commit).toHaveBeenCalledWith({ version: 1, mode: 'blur', blurRadius: 36 })
  })

  it('keeps the local fallback when the account has no preference', async () => {
    const commit = vi.fn()
    const local = { version: 1, mode: 'blur', blurRadius: 24 } as const

    await expect(
      hydrateVideoBackgroundPreference({
        load: async () => null,
        getLocal: () => local,
        commit,
      }),
    ).resolves.toEqual(local)
    expect(commit).not.toHaveBeenCalled()
  })

  it('keeps the call usable when account loading fails', async () => {
    const local = { version: 1, mode: 'none' } as const

    await expect(
      hydrateVideoBackgroundPreference({
        load: async () => {
          throw new Error('offline')
        },
        getLocal: () => local,
        commit: vi.fn(),
      }),
    ).resolves.toEqual(local)
  })
})
