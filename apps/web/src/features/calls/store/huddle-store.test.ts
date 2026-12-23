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

  it('decrements live participant count while others remain', () => {
    useHuddleStore.getState().upsertLive('conversation-1', 'huddle-1', ['user-1', 'user-2'])

    useHuddleStore.getState().removeLiveParticipant('huddle-1', 'user-2')

    expect(useHuddleStore.getState().liveByConversation['conversation-1']).toEqual({
      huddleId: 'huddle-1',
      count: 1,
      participantIds: ['user-1'],
    })
  })

  it('removes the live huddle entry when the last participant leaves', () => {
    useHuddleStore.getState().upsertLive('conversation-1', 'huddle-1', ['user-1'])

    useHuddleStore.getState().removeLiveParticipant('huddle-1', 'user-1')

    expect(useHuddleStore.getState().liveByConversation['conversation-1']).toBeUndefined()
  })

  it('clears stale ended-by-host state when a new active huddle starts', () => {
    useHuddleStore.getState().setEndedByHost(true)

    useHuddleStore
      .getState()
      .setActive({ huddleId: 'huddle-2', conversationId: 'conversation-1', status: 'connecting' })

    expect(useHuddleStore.getState().endedByHost).toBe(false)
  })

  it('retains the meeting identity for a live huddle workspace', () => {
    useHuddleStore.getState().setActive({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      meetingId: 'meeting-1',
      status: 'live',
    })

    expect(useHuddleStore.getState().active?.meetingId).toBe('meeting-1')
  })

  it('does not open a lobby while another huddle is active', () => {
    useHuddleStore
      .getState()
      .setActive({ huddleId: 'huddle-1', conversationId: 'conversation-1', status: 'live' })

    useHuddleStore.getState().setLobby({ conversationId: 'conversation-2', huddleId: 'huddle-2' })

    expect(useHuddleStore.getState().lobby).toBeNull()
  })

  it('returns a reason instead of silently dropping lobby opens while another huddle is active', () => {
    useHuddleStore
      .getState()
      .setActive({ huddleId: 'huddle-1', conversationId: 'conversation-1', status: 'live' })

    const result = useHuddleStore
      .getState()
      .tryOpenLobby({ conversationId: 'conversation-2', huddleId: 'huddle-2' })

    expect(result).toEqual({ ok: false, reason: 'active-huddle' })
    expect(useHuddleStore.getState().lobby).toBeNull()
  })

  it('returns a reason instead of silently dropping lobby opens while a popout is present', () => {
    useHuddleStore.getState().setWindowConversationId('conversation-1')

    const result = useHuddleStore
      .getState()
      .tryOpenLobby({ conversationId: 'conversation-2', huddleId: 'huddle-2' })

    expect(result).toEqual({ ok: false, reason: 'huddle-window' })
    expect(useHuddleStore.getState().lobby).toBeNull()
  })

  it('atomically opens the lobby and reports success', () => {
    const result = useHuddleStore
      .getState()
      .tryOpenLobby({ conversationId: 'conversation-1', huddleId: 'huddle-1' })

    expect(result).toEqual({ ok: true })
    expect(useHuddleStore.getState().lobby).toEqual({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
    })
  })

  it('does not open a lobby while a huddle window is already present', () => {
    useHuddleStore.getState().setWindowConversationId('conversation-1')

    useHuddleStore.getState().setLobby({ conversationId: 'conversation-2', huddleId: 'huddle-2' })

    expect(useHuddleStore.getState().lobby).toBeNull()
  })

  it('tracks the active huddle window with conversation, huddle id, and heartbeat time', () => {
    useHuddleStore.getState().setHuddleWindow({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      lastSeenAt: 1_000,
    })

    expect(useHuddleStore.getState().windowConversationId).toBe('conversation-1')
    expect(useHuddleStore.getState().huddleWindow).toEqual({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      lastSeenAt: 1_000,
    })
  })

  it('clears stale huddle window presence by heartbeat age', () => {
    useHuddleStore.getState().setHuddleWindow({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      lastSeenAt: 1_000,
    })

    const cleared = useHuddleStore.getState().expireStaleHuddleWindow(7_001, 5_000)

    expect(cleared).toBe(true)
    expect(useHuddleStore.getState().windowConversationId).toBeNull()
    expect(useHuddleStore.getState().huddleWindow).toBeNull()
  })

  it('keeps fresh huddle window presence during stale checks', () => {
    useHuddleStore.getState().setHuddleWindow({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      lastSeenAt: 4_000,
    })

    const cleared = useHuddleStore.getState().expireStaleHuddleWindow(7_000, 5_000)

    expect(cleared).toBe(false)
    expect(useHuddleStore.getState().huddleWindow?.conversationId).toBe('conversation-1')
  })

  it('clears live recording metadata when recording fails', () => {
    useHuddleStore.getState().setRecording({
      status: 'recording',
      meetingId: 'meeting-1',
      startedById: 'user-1',
    })

    useHuddleStore.getState().setRecording({ status: 'failed' })

    expect(useHuddleStore.getState().recording).toEqual({ status: 'failed' })
  })

  it('clears starter metadata when recording becomes ready', () => {
    useHuddleStore.getState().setRecording({
      status: 'recording',
      meetingId: 'meeting-1',
      startedById: 'user-1',
    })

    useHuddleStore.getState().setRecording({ status: 'ready', meetingId: 'meeting-1' })

    expect(useHuddleStore.getState().recording).toEqual({
      status: 'ready',
      meetingId: 'meeting-1',
    })
  })

  it('does not regress a ready recording back to processing from a late event', () => {
    useHuddleStore.getState().setRecording({ status: 'ready', meetingId: 'meeting-1' })

    useHuddleStore.getState().setRecording({ status: 'processing' })

    expect(useHuddleStore.getState().recording).toEqual({
      status: 'ready',
      meetingId: 'meeting-1',
    })
  })

  it('does not regress a failed recording back to processing from a late event', () => {
    useHuddleStore.getState().setRecording({ status: 'failed' })

    useHuddleStore.getState().setRecording({ status: 'processing' })

    expect(useHuddleStore.getState().recording).toEqual({ status: 'failed' })
  })

  it('stores local LiveKit state for every huddle UI consumer', () => {
    useHuddleStore.getState().setActiveSpeakerId('user-2')
    useHuddleStore.getState().setLocalMediaState({
      micOn: true,
      camOn: true,
      screenOn: true,
    })
    useHuddleStore.getState().setLocalRoleState({
      isHuddleStarter: true,
      isAdmin: true,
    })

    expect(useHuddleStore.getState()).toMatchObject({
      activeSpeakerId: 'user-2',
      micOn: true,
      camOn: true,
      screenOn: true,
      isHuddleStarter: true,
      isAdmin: true,
    })
  })

  it('clears local LiveKit state when leaving a huddle', () => {
    useHuddleStore.getState().setActiveSpeakerId('user-2')
    useHuddleStore.getState().setLocalMediaState({
      micOn: true,
      camOn: true,
      screenOn: true,
    })
    useHuddleStore.getState().setLocalRoleState({
      isHuddleStarter: true,
      isAdmin: true,
    })

    useHuddleStore.getState().clearActive()

    expect(useHuddleStore.getState()).toMatchObject({
      activeSpeakerId: null,
      micOn: false,
      camOn: false,
      screenOn: false,
      isHuddleStarter: false,
      isAdmin: false,
    })
  })
})
