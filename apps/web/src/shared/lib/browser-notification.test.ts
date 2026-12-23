import { afterEach, describe, expect, it, vi } from 'vitest'
import { closeByTag, fire } from './browser-notification'

describe('browser notification lifecycle', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('closes an active notification by tag', () => {
    const closed: string[] = []

    class FakeNotification {
      static permission = 'granted'
      onclose: (() => void) | null = null
      readonly tag: string

      constructor(_title: string, options?: NotificationOptions) {
        this.tag = options?.tag ?? ''
      }

      close() {
        closed.push(this.tag)
        this.onclose?.()
      }
    }

    vi.stubGlobal('Notification', FakeNotification)
    vi.stubGlobal('window', { Notification: FakeNotification })
    vi.stubGlobal('document', { hidden: true })

    fire({ title: 'Incoming huddle', tag: 'incoming-call:huddle-1' })
    closeByTag('incoming-call:huddle-1')
    closeByTag('incoming-call:huddle-1')

    expect(closed).toEqual(['incoming-call:huddle-1'])
  })

  it('keeps incoming call notifications visible for the full ring duration', () => {
    vi.useFakeTimers()
    const closed: string[] = []

    class FakeNotification {
      static permission = 'granted'
      onclose: (() => void) | null = null
      readonly tag: string

      constructor(_title: string, options?: NotificationOptions) {
        this.tag = options?.tag ?? ''
      }

      close() {
        closed.push(this.tag)
        this.onclose?.()
      }
    }

    vi.stubGlobal('Notification', FakeNotification)
    vi.stubGlobal('window', { Notification: FakeNotification })
    vi.stubGlobal('document', { hidden: true })

    fire({ type: 'CALL_INCOMING', title: 'Incoming huddle', tag: 'incoming-call:huddle-2' })
    vi.advanceTimersByTime(10_000)
    expect(closed).toEqual([])

    vi.advanceTimersByTime(35_000)
    expect(closed).toEqual(['incoming-call:huddle-2'])
  })

  it('still shows an incoming call notification when BroadcastChannel is blocked', () => {
    const shown: string[] = []

    class FakeNotification {
      static permission = 'granted'
      onclose: (() => void) | null = null

      constructor(title: string) {
        shown.push(title)
      }

      close() {
        this.onclose?.()
      }
    }

    class BlockedBroadcastChannel {
      constructor() {
        throw new Error('BroadcastChannel blocked')
      }
    }

    vi.stubGlobal('Notification', FakeNotification)
    vi.stubGlobal('BroadcastChannel', BlockedBroadcastChannel)
    vi.stubGlobal('window', { Notification: FakeNotification })
    vi.stubGlobal('document', { hidden: true })

    expect(() =>
      fire({ type: 'CALL_INCOMING', title: 'Incoming huddle', tag: 'incoming-call:huddle-3' }),
    ).not.toThrow()
    expect(shown).toEqual(['Incoming huddle'])
  })
})
