import { describe, expect, it, vi } from 'vitest'

describe('huddle store storage fallback', () => {
  it('loads and updates audio preferences when localStorage is blocked', async () => {
    vi.resetModules()
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => {
        throw new Error('storage blocked')
      }),
      setItem: vi.fn(() => {
        throw new Error('storage blocked')
      }),
      removeItem: vi.fn(() => {
        throw new Error('storage blocked')
      }),
      clear: vi.fn(),
    })

    const { useHuddleStore } = await import('./huddle-store')

    expect(useHuddleStore.getState().pttEnabled).toBe(false)
    expect(useHuddleStore.getState().noiseCancellationEnabled).toBe(true)
    expect(() => useHuddleStore.getState().setPttEnabled(true)).not.toThrow()
    expect(() => useHuddleStore.getState().setNoiseCancellationEnabled(false)).not.toThrow()
    expect(useHuddleStore.getState().pttEnabled).toBe(true)
    expect(useHuddleStore.getState().noiseCancellationEnabled).toBe(false)
  })
})
