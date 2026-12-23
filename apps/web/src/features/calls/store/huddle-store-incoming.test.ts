import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('localStorage', {
  getItem: vi.fn(() => null),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
})

const { useHuddleStore } = await import('./huddle-store')
const initialState = useHuddleStore.getInitialState()

describe('huddle store', () => {
  beforeEach(() => {
    useHuddleStore.setState(initialState, true)
  })

  it('stores incoming huddles for a persistent call surface', () => {
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        conversationName: 'General',
        projectId: null,
        startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
      },
      1_000,
    )

    expect(useHuddleStore.getState().incomingCalls).toEqual([
      {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        conversationName: 'General',
        projectId: null,
        startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
        receivedAt: 1_000,
      },
    ])
  })

  it('updates an incoming huddle without duplicating it', () => {
    const call = {
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      conversationName: 'General',
      projectId: null,
      startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
    }

    useHuddleStore.getState().upsertIncomingCall(call, 1_000)
    useHuddleStore
      .getState()
      .upsertIncomingCall({ ...call, conversationName: 'Renamed room' }, 2_000)

    expect(useHuddleStore.getState().incomingCalls).toEqual([
      expect.objectContaining({
        huddleId: 'huddle-1',
        conversationName: 'Renamed room',
        receivedAt: 2_000,
      }),
    ])
  })

  it('removes incoming huddles by id and by conversation', () => {
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        conversationName: 'General',
        projectId: null,
        startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
      },
      1_000,
    )
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-2',
        conversationId: 'conversation-2',
        conversationName: 'Sales',
        projectId: null,
        startedBy: { id: 'user-2', name: 'Grace Hopper', avatarUrl: null },
      },
      1_000,
    )

    useHuddleStore.getState().removeIncomingCall('huddle-1')
    expect(useHuddleStore.getState().incomingCalls.map((c) => c.huddleId)).toEqual(['huddle-2'])

    useHuddleStore.getState().clearIncomingCallsForConversation('conversation-2')
    expect(useHuddleStore.getState().incomingCalls).toEqual([])
  })

  it('returns the removed incoming huddle so failed decline requests can restore it', () => {
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        conversationName: 'General',
        projectId: null,
        startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
      },
      1_000,
    )

    const removed = useHuddleStore.getState().removeIncomingCall('huddle-1')

    expect(removed).toEqual({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      conversationName: 'General',
      projectId: null,
      startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
      receivedAt: 1_000,
    })
    expect(useHuddleStore.getState().incomingCalls).toEqual([])
  })

  it('expires old incoming huddles from the persistent surface', () => {
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-old',
        conversationId: 'conversation-1',
        conversationName: 'General',
        projectId: null,
        startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
      },
      1_000,
    )
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-fresh',
        conversationId: 'conversation-2',
        conversationName: 'Sales',
        projectId: null,
        startedBy: { id: 'user-2', name: 'Grace Hopper', avatarUrl: null },
      },
      44_000,
    )

    const removed = useHuddleStore.getState().expireIncomingCalls(46_001, 45_000)

    expect(removed).toEqual(['huddle-old'])
    expect(useHuddleStore.getState().incomingCalls.map((c) => c.huddleId)).toEqual(['huddle-fresh'])
  })

  it('keeps the incoming huddle visible when accepting is blocked by an active call', () => {
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-2',
        conversationId: 'conversation-2',
        conversationName: 'Sales',
        projectId: null,
        startedBy: { id: 'user-2', name: 'Grace Hopper', avatarUrl: null },
      },
      1_000,
    )
    useHuddleStore
      .getState()
      .setActive({ huddleId: 'huddle-1', conversationId: 'conversation-1', status: 'live' })

    const result = (useHuddleStore.getState() as any).tryAcceptIncomingCall({
      conversationId: 'conversation-2',
      huddleId: 'huddle-2',
    })

    expect(result).toEqual({ ok: false, reason: 'active-huddle' })
    expect(useHuddleStore.getState().lobby).toBeNull()
    expect(useHuddleStore.getState().incomingCalls.map((c) => c.huddleId)).toEqual(['huddle-2'])
  })

  it('opens the lobby and removes the incoming huddle when accepting succeeds', () => {
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        conversationName: 'General',
        projectId: null,
        startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
      },
      1_000,
    )

    const result = (useHuddleStore.getState() as any).tryAcceptIncomingCall({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
    })

    expect(result).toEqual({ ok: true })
    expect(useHuddleStore.getState().lobby).toEqual({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
    })
    expect(useHuddleStore.getState().incomingCalls).toEqual([])
  })

  it('clears stale incoming huddles for the accepted conversation', () => {
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-old',
        conversationId: 'conversation-1',
        conversationName: 'General',
        projectId: null,
        startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
      },
      1_000,
    )
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-current',
        conversationId: 'conversation-1',
        conversationName: 'General',
        projectId: null,
        startedBy: { id: 'user-2', name: 'Grace Hopper', avatarUrl: null },
      },
      2_000,
    )
    useHuddleStore.getState().upsertIncomingCall(
      {
        huddleId: 'huddle-other',
        conversationId: 'conversation-2',
        conversationName: 'Sales',
        projectId: null,
        startedBy: { id: 'user-3', name: 'Katherine Johnson', avatarUrl: null },
      },
      2_000,
    )

    const result = (useHuddleStore.getState() as any).tryAcceptIncomingCall({
      conversationId: 'conversation-1',
      huddleId: 'huddle-current',
    })

    expect(result).toEqual({ ok: true })
    expect(useHuddleStore.getState().incomingCalls.map((call) => call.huddleId)).toEqual([
      'huddle-other',
    ])
  })
})
