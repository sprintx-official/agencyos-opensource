import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('notification broadcast dedup', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('allows notifications when BroadcastChannel construction is blocked', async () => {
    class BlockedBroadcastChannel {
      constructor() {
        throw new Error('BroadcastChannel blocked')
      }
    }

    vi.stubGlobal('window', {})
    vi.stubGlobal('BroadcastChannel', BlockedBroadcastChannel)

    const { claimNotification } = await import('./notification-broadcast')

    expect(() => claimNotification('incoming-call:huddle-1')).not.toThrow()
    expect(claimNotification('incoming-call:huddle-1')).toBe(true)
  })
})
