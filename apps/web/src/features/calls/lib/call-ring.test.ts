import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  beginIncomingRing,
  cancelIncomingRing,
  dismissIncomingRing,
  isIncomingDismissed,
  silenceIncomingRing,
} from './call-ring'

describe('incoming call ring state', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not suppress a huddle after only silencing the current toast', () => {
    const onTimeout = vi.fn()

    beginIncomingRing('huddle-silenced', onTimeout)
    silenceIncomingRing('huddle-silenced')
    beginIncomingRing('huddle-silenced', onTimeout)

    vi.advanceTimersByTime(45_000)

    expect(onTimeout).toHaveBeenCalledWith('huddle-silenced')
    expect(isIncomingDismissed('huddle-silenced')).toBe(true)
  })

  it('suppresses a huddle after the user explicitly dismisses it', () => {
    const onTimeout = vi.fn()

    beginIncomingRing('huddle-dismissed', onTimeout)
    dismissIncomingRing('huddle-dismissed')
    beginIncomingRing('huddle-dismissed', onTimeout)

    vi.advanceTimersByTime(45_000)

    expect(onTimeout).not.toHaveBeenCalled()
    expect(isIncomingDismissed('huddle-dismissed')).toBe(true)
  })

  it('cancels a huddle without keeping it dismissed forever', () => {
    const onTimeout = vi.fn()

    beginIncomingRing('huddle-cancelled', onTimeout)
    cancelIncomingRing('huddle-cancelled')
    beginIncomingRing('huddle-cancelled', onTimeout)

    vi.advanceTimersByTime(45_000)

    expect(onTimeout).toHaveBeenCalledWith('huddle-cancelled')
  })

  it('uses the latest timeout handler when a push ring is followed by websocket state', () => {
    const pushTimeout = vi.fn()
    const socketTimeout = vi.fn()

    beginIncomingRing('huddle-push-race', pushTimeout)
    beginIncomingRing('huddle-push-race', socketTimeout)

    vi.advanceTimersByTime(45_000)

    expect(pushTimeout).not.toHaveBeenCalled()
    expect(socketTimeout).toHaveBeenCalledWith('huddle-push-race')
    expect(isIncomingDismissed('huddle-push-race')).toBe(true)
  })
})
