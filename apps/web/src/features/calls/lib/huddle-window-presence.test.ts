import { describe, expect, it, vi } from 'vitest'
import {
  applyHuddleWindowPresenceMessage,
  buildHuddleWindowPresence,
  postHuddleWindowPresence,
  requestHuddleWindowControl,
  requestHuddleWindowFocus,
  shouldApplyHuddleWindowTerminalMessage,
  subscribeHuddleWindowPresence,
} from './huddle-window-presence'

describe('huddle window presence helpers', () => {
  it('builds live heartbeat presence with huddle identity', () => {
    expect(buildHuddleWindowPresence('conversation-1', 'huddle-1', 1_000)).toEqual({
      type: 'LIVE',
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      lastSeenAt: 1_000,
    })
  })

  it('applies live heartbeat messages to store state', () => {
    const setHuddleWindow = vi.fn()
    const setEndedByHost = vi.fn()

    applyHuddleWindowPresenceMessage(
      { type: 'LIVE', conversationId: 'conversation-1', huddleId: 'huddle-1', lastSeenAt: 1_000 },
      { setHuddleWindow, setEndedByHost },
    )

    expect(setHuddleWindow).toHaveBeenCalledWith({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      lastSeenAt: 1_000,
    })
    expect(setEndedByHost).not.toHaveBeenCalled()
  })

  it('defaults missing live heartbeat timestamps for rolling-deploy compatibility', () => {
    const setHuddleWindow = vi.fn()
    const setEndedByHost = vi.fn()
    vi.spyOn(Date, 'now').mockReturnValue(5_000)

    applyHuddleWindowPresenceMessage(
      { type: 'LIVE', conversationId: 'conversation-1', huddleId: 'huddle-1' } as never,
      { setHuddleWindow, setEndedByHost },
    )

    expect(setHuddleWindow).toHaveBeenCalledWith({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      lastSeenAt: 5_000,
    })
  })

  it('clears store state and marks host-ended when the popout reports host end', () => {
    const setHuddleWindow = vi.fn()
    const setEndedByHost = vi.fn()

    applyHuddleWindowPresenceMessage(
      { type: 'ENDED_BY_HOST', conversationId: 'conversation-1', huddleId: 'huddle-1' },
      { setHuddleWindow, setEndedByHost },
    )

    expect(setHuddleWindow).toHaveBeenCalledWith(null)
    expect(setEndedByHost).toHaveBeenCalledWith(true)
  })

  it('applies terminal messages only to the matching active popout presence', () => {
    const current = {
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      lastSeenAt: 1_000,
    }

    expect(
      shouldApplyHuddleWindowTerminalMessage(
        { type: 'ENDED', conversationId: 'conversation-1', huddleId: 'huddle-1' },
        current,
      ),
    ).toBe(true)
    expect(
      shouldApplyHuddleWindowTerminalMessage(
        { type: 'ENDED', conversationId: 'conversation-2', huddleId: 'huddle-2' },
        current,
      ),
    ).toBe(false)
    expect(shouldApplyHuddleWindowTerminalMessage({ type: 'ENDED' }, current)).toBe(false)
  })

  it('ignores stale terminal messages from a different popout window', () => {
    const setHuddleWindow = vi.fn()
    const setEndedByHost = vi.fn()

    applyHuddleWindowPresenceMessage(
      { type: 'ENDED', conversationId: 'conversation-2', huddleId: 'huddle-2' },
      {
        getHuddleWindow: () => ({
          conversationId: 'conversation-1',
          huddleId: 'huddle-1',
          lastSeenAt: 1_000,
        }),
        setHuddleWindow,
        setEndedByHost,
      },
    )

    expect(setHuddleWindow).not.toHaveBeenCalled()
    expect(setEndedByHost).not.toHaveBeenCalled()
  })

  it('posts a focus request for the active popout huddle', () => {
    const postMessage = vi.fn()
    const close = vi.fn()

    requestHuddleWindowFocus({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      channelFactory: () => ({ postMessage, close }),
    })

    expect(postMessage).toHaveBeenCalledWith({
      type: 'FOCUS',
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
    })
    expect(close).toHaveBeenCalled()
  })

  it('does not let BroadcastChannel factory failures interrupt teardown paths', () => {
    expect(() =>
      postHuddleWindowPresence(
        { type: 'ENDED', conversationId: 'conversation-1', huddleId: 'huddle-1' },
        () => {
          throw new Error('BroadcastChannel unavailable')
        },
      ),
    ).not.toThrow()
  })

  it('closes the BroadcastChannel when posting presence fails', () => {
    const postMessage = vi.fn(() => {
      throw new Error('post failed')
    })
    const close = vi.fn()

    expect(() =>
      postHuddleWindowPresence(
        { type: 'ENDED', conversationId: 'conversation-1', huddleId: 'huddle-1' },
        () => ({ postMessage, close }),
      ),
    ).not.toThrow()

    expect(close).toHaveBeenCalled()
  })

  it('subscribes to focus and presence messages with a disposable listener', () => {
    const channel = {
      onmessage: null as ((event: MessageEvent) => void) | null,
      postMessage: vi.fn(),
      close: vi.fn(),
    }
    const onMessage = vi.fn()

    const unsubscribe = subscribeHuddleWindowPresence(onMessage, () => channel)

    channel.onmessage?.({
      data: { type: 'FOCUS', conversationId: 'conversation-1', huddleId: 'huddle-1' },
    } as MessageEvent)
    expect(onMessage).toHaveBeenCalledWith({
      type: 'FOCUS',
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
    })

    unsubscribe()
    expect(channel.close).toHaveBeenCalled()
  })

  it('does not throw when BroadcastChannel subscription is unavailable', () => {
    const onMessage = vi.fn()

    const unsubscribe = subscribeHuddleWindowPresence(onMessage, () => {
      throw new Error('BroadcastChannel unavailable')
    })

    expect(onMessage).not.toHaveBeenCalled()
    expect(() => unsubscribe()).not.toThrow()
  })

  it('carries call details on live heartbeats', () => {
    const setHuddleWindow = vi.fn()
    const call = { micOn: false, camOn: false, screenOn: false, people: [], ringing: [] }

    applyHuddleWindowPresenceMessage(
      buildHuddleWindowPresence('conversation-1', 'huddle-1', 1_000, call),
      { setHuddleWindow, setEndedByHost: vi.fn() },
    )

    expect(setHuddleWindow).toHaveBeenCalledWith(expect.objectContaining({ call }))
  })

  it('keeps the last call details for the same window when a heartbeat has none', () => {
    const setHuddleWindow = vi.fn()
    const call = { micOn: true, camOn: false, screenOn: false, people: [], ringing: [] }

    applyHuddleWindowPresenceMessage(
      { type: 'LIVE', conversationId: 'conversation-1', huddleId: 'huddle-1', lastSeenAt: 2_000 },
      {
        getHuddleWindow: () => ({ conversationId: 'conversation-1', lastSeenAt: 1_000, call }),
        setHuddleWindow,
        setEndedByHost: vi.fn(),
      },
    )

    expect(setHuddleWindow).toHaveBeenCalledWith(expect.objectContaining({ call }))
  })

  it('posts call control requests for the call window', () => {
    const postMessage = vi.fn()
    const close = vi.fn()

    requestHuddleWindowControl({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      action: 'TOGGLE_MIC',
      channelFactory: () => ({ postMessage, close }),
    })

    expect(postMessage).toHaveBeenCalledWith({
      type: 'CONTROL',
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      action: 'TOGGLE_MIC',
    })
    expect(close).toHaveBeenCalled()
  })
})
