import { describe, expect, it, vi } from 'vitest'
import { subscribeToMediaDeviceChanges } from './media-device-events'

describe('media device event subscription', () => {
  it('does not throw when devicechange events are unsupported', () => {
    const target = {}
    const listener = vi.fn()

    expect(() => subscribeToMediaDeviceChanges(target, listener)).not.toThrow()
    expect(subscribeToMediaDeviceChanges(target, listener)).toEqual(expect.any(Function))
  })

  it('removes the listener when cleanup runs', () => {
    const target = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }
    const listener = vi.fn()

    const cleanup = subscribeToMediaDeviceChanges(target, listener)
    cleanup()

    expect(target.addEventListener).toHaveBeenCalledWith('devicechange', listener)
    expect(target.removeEventListener).toHaveBeenCalledWith('devicechange', listener)
  })
})
