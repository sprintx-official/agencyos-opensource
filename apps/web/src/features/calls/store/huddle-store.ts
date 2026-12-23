import { create } from 'zustand'
import type {
  CallIncomingEvent,
  CallVideoBackgroundPreference,
  HuddleRecipientStatus,
  HuddleRecipientView,
} from '@agencyos/types'
import {
  getStoredNoiseCancellationEnabled,
  getStoredPushToTalkEnabled,
  getStoredVideoBackgroundPreference,
  setStoredNoiseCancellationEnabled,
  setStoredPushToTalkEnabled,
  setStoredVideoBackgroundPreference,
} from '../lib/huddle-preferences'

export type HuddleStatus = 'connecting' | 'live' | 'reconnecting' | 'ended'

type DockCorner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'

type RecordingStatus = 'idle' | 'recording' | 'processing' | 'ready' | 'failed'

export interface RecordingState {
  status: RecordingStatus
  meetingId?: string
  startedById?: string
  meetingOwnerId?: string | null
  stoppable?: boolean
  startedAt?: number | null
}

export interface HuddleParticipant {
  identity: string
  name: string
  isSpeaking: boolean
  micOn: boolean
  camOn: boolean
  isHuddleStarter?: boolean
}

interface ActiveHuddle {
  huddleId: string
  conversationId: string
  meetingId?: string | null
  status: HuddleStatus
  startedAt?: string
}

interface LobbyHuddle {
  conversationId: string
  huddleId?: string
}

export type OpenLobbyBlockReason = 'active-huddle' | 'huddle-window'

type OpenLobbyResult = { ok: true } | { ok: false; reason: OpenLobbyBlockReason }

interface LiveHuddle {
  huddleId: string
  count: number
  participantIds: string[]
}

export interface HuddleWindowPerson {
  id: string
  name: string
  avatarUrl?: string | null
  speaking?: boolean
}

export interface HuddleWindowCallState {
  micOn: boolean
  camOn: boolean
  screenOn: boolean
  startedAt?: number
  people: HuddleWindowPerson[]
  ringing: HuddleWindowPerson[]
}

export interface HuddleWindowPresence {
  conversationId: string
  huddleId?: string
  lastSeenAt: number
  call?: HuddleWindowCallState
}

export interface IncomingCall extends CallIncomingEvent {
  receivedAt: number
}

interface HuddleState {
  active: ActiveHuddle | null
  lobby: LobbyHuddle | null
  incomingCalls: IncomingCall[]
  participants: HuddleParticipant[]
  recipients: HuddleRecipientView[]
  liveByConversation: Record<string, LiveHuddle>
  recording: RecordingState
  readyMeetingByConversation: Record<string, string>
  dockCorner: DockCorner
  pttEnabled: boolean
  noiseCancellationEnabled: boolean
  videoBackgroundPreference: CallVideoBackgroundPreference
  expanded: boolean
  pinnedParticipants: Set<string>
  mediaEpoch: number
  windowConversationId: string | null
  huddleWindow: HuddleWindowPresence | null
  endedByHost: boolean
  activeSpeakerId: string | null
  micOn: boolean
  camOn: boolean
  screenOn: boolean
  isHuddleStarter: boolean
  isAdmin: boolean

  setActive: (a: ActiveHuddle) => void
  clearActive: () => void
  tryOpenLobby: (l: LobbyHuddle) => OpenLobbyResult
  setLobby: (l: LobbyHuddle) => void
  clearLobby: () => void
  upsertIncomingCall: (call: CallIncomingEvent, receivedAt?: number) => void
  removeIncomingCall: (huddleId: string) => IncomingCall | null
  clearIncomingCallsForConversation: (conversationId: string) => void
  tryAcceptIncomingCall: (l: { conversationId: string; huddleId: string }) => OpenLobbyResult
  expireIncomingCalls: (now: number, maxAgeMs: number) => string[]
  setStatus: (s: HuddleStatus) => void
  setParticipants: (p: HuddleParticipant[]) => void
  setRecipients: (r: HuddleRecipientView[]) => void
  updateRecipientStatus: (userId: string, status: HuddleRecipientStatus) => void
  upsertLive: (conversationId: string, huddleId: string, participantIds: string[]) => void
  addLiveParticipant: (huddleId: string, userId: string) => void
  removeLiveParticipant: (huddleId: string, userId: string) => void
  removeLive: (conversationId: string) => void
  setRecording: (partial: Partial<RecordingState>) => void
  resetRecording: () => void
  setReadyMeeting: (conversationId: string, meetingId: string) => void
  setDockCorner: (c: DockCorner) => void
  setPttEnabled: (v: boolean) => void
  setNoiseCancellationEnabled: (v: boolean) => void
  setVideoBackgroundPreference: (v: CallVideoBackgroundPreference) => void
  setExpanded: (v: boolean) => void
  togglePinned: (identity: string) => void
  bumpMediaEpoch: () => void
  setWindowConversationId: (id: string | null) => void
  setHuddleWindow: (presence: HuddleWindowPresence | null) => void
  expireStaleHuddleWindow: (now: number, maxAgeMs: number) => boolean
  setEndedByHost: (v: boolean) => void
  setActiveSpeakerId: (id: string | null) => void
  setLocalMediaState: (state: Partial<Pick<HuddleState, 'micOn' | 'camOn' | 'screenOn'>>) => void
  setLocalRoleState: (state: Partial<Pick<HuddleState, 'isHuddleStarter' | 'isAdmin'>>) => void
}

const DEFAULT_RECORDING: RecordingState = { status: 'idle' }

function normalizeRecordingState(
  current: RecordingState,
  partial: Partial<RecordingState>,
): RecordingState {
  if (
    (current.status === 'ready' || current.status === 'failed') &&
    (partial.status === 'processing' ||
      (partial.status === 'recording' &&
        (!partial.meetingId || partial.meetingId === current.meetingId)))
  ) {
    return current
  }

  const next = { ...current, ...partial }
  if (next.status === 'idle') return DEFAULT_RECORDING
  if (next.status === 'failed') return { status: 'failed' }
  if (next.status === 'ready') {
    return next.meetingId ? { status: 'ready', meetingId: next.meetingId } : { status: 'ready' }
  }
  if (next.status === 'processing') {
    return next.meetingId
      ? { status: 'processing', meetingId: next.meetingId }
      : { status: 'processing' }
  }
  return next
}

export const useHuddleStore = create<HuddleState>((set) => ({
  active: null,
  lobby: null,
  incomingCalls: [],
  participants: [],
  recipients: [],
  liveByConversation: {},
  recording: DEFAULT_RECORDING,
  readyMeetingByConversation: {},
  dockCorner: 'bottom-right',
  pttEnabled: getStoredPushToTalkEnabled(),
  noiseCancellationEnabled: getStoredNoiseCancellationEnabled(),
  videoBackgroundPreference: getStoredVideoBackgroundPreference(),
  expanded: false,
  pinnedParticipants: new Set<string>(),
  mediaEpoch: 0,
  windowConversationId: null,
  huddleWindow: null,
  endedByHost: false,
  activeSpeakerId: null,
  micOn: false,
  camOn: false,
  screenOn: false,
  isHuddleStarter: false,
  isAdmin: false,

  setActive: (a) => set({ active: a, endedByHost: false }),
  clearActive: () =>
    set({
      active: null,
      participants: [],
      recipients: [],
      recording: DEFAULT_RECORDING,
      expanded: false,
      endedByHost: false,
      activeSpeakerId: null,
      micOn: false,
      camOn: false,
      screenOn: false,
      isHuddleStarter: false,
      isAdmin: false,
    }),
  tryOpenLobby: (l) => {
    const state = useHuddleStore.getState()
    if (state.active) return { ok: false, reason: 'active-huddle' }
    if (state.windowConversationId) return { ok: false, reason: 'huddle-window' }
    set({ lobby: l })
    return { ok: true }
  },
  setLobby: (l) => {
    useHuddleStore.getState().tryOpenLobby(l)
  },
  clearLobby: () => set({ lobby: null }),
  upsertIncomingCall: (call, receivedAt = Date.now()) =>
    set((state) => {
      const incoming = { ...call, receivedAt }
      const existingIndex = state.incomingCalls.findIndex((c) => c.huddleId === call.huddleId)
      if (existingIndex === -1) {
        return { incomingCalls: [...state.incomingCalls, incoming] }
      }
      const incomingCalls = [...state.incomingCalls]
      incomingCalls[existingIndex] = incoming
      return { incomingCalls }
    }),
  removeIncomingCall: (huddleId) => {
    let removed: IncomingCall | null = null
    set((state) => ({
      incomingCalls: state.incomingCalls.filter((call) => {
        if (call.huddleId !== huddleId) return true
        removed = call
        return false
      }),
    }))
    return removed
  },
  clearIncomingCallsForConversation: (conversationId) =>
    set((state) => ({
      incomingCalls: state.incomingCalls.filter((call) => call.conversationId !== conversationId),
    })),
  tryAcceptIncomingCall: (l) => {
    const state = useHuddleStore.getState()
    if (state.active) return { ok: false, reason: 'active-huddle' }
    if (state.windowConversationId) return { ok: false, reason: 'huddle-window' }
    set((state) => ({
      lobby: l,
      incomingCalls: state.incomingCalls.filter(
        (call) => call.huddleId !== l.huddleId && call.conversationId !== l.conversationId,
      ),
    }))
    return { ok: true }
  },
  expireIncomingCalls: (now, maxAgeMs) => {
    const removed: string[] = []
    set((state) => {
      const fresh = state.incomingCalls.filter((call) => {
        const expired = now - call.receivedAt > maxAgeMs
        if (expired) removed.push(call.huddleId)
        return !expired
      })
      if (fresh.length === state.incomingCalls.length) return state
      return { incomingCalls: fresh }
    })
    return removed
  },
  setStatus: (s) =>
    set((state) => (state.active ? { active: { ...state.active, status: s } } : state)),
  setParticipants: (p) => set({ participants: p }),
  setRecipients: (r) => set({ recipients: r }),
  updateRecipientStatus: (userId, status) =>
    set((state) => ({
      recipients: state.recipients.map((r) => (r.userId === userId ? { ...r, status } : r)),
    })),
  upsertLive: (conversationId, huddleId, participantIds) =>
    set((state) => {
      const ids = Array.from(new Set(participantIds))
      return {
        liveByConversation: {
          ...state.liveByConversation,
          [conversationId]: { huddleId, count: ids.length, participantIds: ids },
        },
      }
    }),
  addLiveParticipant: (huddleId, userId) =>
    set((state) => {
      const entry = Object.entries(state.liveByConversation).find(
        ([, v]) => v.huddleId === huddleId,
      )
      if (!entry) return state
      const [convId, live] = entry
      if (live.participantIds.includes(userId)) return state
      const participantIds = [...live.participantIds, userId]
      return {
        liveByConversation: {
          ...state.liveByConversation,
          [convId]: { ...live, count: participantIds.length, participantIds },
        },
      }
    }),
  removeLiveParticipant: (huddleId, userId) =>
    set((state) => {
      const entry = Object.entries(state.liveByConversation).find(
        ([, v]) => v.huddleId === huddleId,
      )
      if (!entry) return state
      const [convId, live] = entry
      if (!live.participantIds.includes(userId)) return state
      const participantIds = live.participantIds.filter((id) => id !== userId)
      if (participantIds.length === 0) {
        const { [convId]: _, ...rest } = state.liveByConversation
        return { liveByConversation: rest }
      }
      return {
        liveByConversation: {
          ...state.liveByConversation,
          [convId]: { ...live, count: participantIds.length, participantIds },
        },
      }
    }),
  removeLive: (conversationId) =>
    set((state) => {
      const { [conversationId]: _, ...rest } = state.liveByConversation
      return { liveByConversation: rest }
    }),
  setRecording: (partial) =>
    set((state) => ({ recording: normalizeRecordingState(state.recording, partial) })),
  resetRecording: () => set({ recording: DEFAULT_RECORDING }),
  setReadyMeeting: (conversationId, meetingId) =>
    set((state) => ({
      readyMeetingByConversation: {
        ...state.readyMeetingByConversation,
        [conversationId]: meetingId,
      },
    })),
  setDockCorner: (c) => set({ dockCorner: c }),
  setPttEnabled: (v) => {
    setStoredPushToTalkEnabled(v)
    set({ pttEnabled: v })
  },
  setNoiseCancellationEnabled: (v) => {
    setStoredNoiseCancellationEnabled(v)
    set({ noiseCancellationEnabled: v })
  },
  setVideoBackgroundPreference: (v) => {
    setStoredVideoBackgroundPreference(v)
    set({ videoBackgroundPreference: v })
  },
  setExpanded: (v) => set({ expanded: v }),
  togglePinned: (identity) =>
    set((state) => {
      const next = new Set(state.pinnedParticipants)
      if (next.has(identity)) {
        next.delete(identity)
      } else {
        next.add(identity)
      }
      return { pinnedParticipants: next }
    }),
  bumpMediaEpoch: () => set((state) => ({ mediaEpoch: state.mediaEpoch + 1 })),
  setWindowConversationId: (id) =>
    set((state) => ({
      windowConversationId: id,
      huddleWindow: id
        ? {
            conversationId: id,
            huddleId:
              state.huddleWindow?.conversationId === id ? state.huddleWindow.huddleId : undefined,
            lastSeenAt:
              state.huddleWindow?.conversationId === id
                ? state.huddleWindow.lastSeenAt
                : Date.now(),
          }
        : null,
    })),
  setHuddleWindow: (presence) =>
    set({
      huddleWindow: presence,
      windowConversationId: presence?.conversationId ?? null,
    }),
  expireStaleHuddleWindow: (now, maxAgeMs) => {
    let cleared = false
    set((state) => {
      if (!state.huddleWindow || now - state.huddleWindow.lastSeenAt <= maxAgeMs) return state
      cleared = true
      return { huddleWindow: null, windowConversationId: null }
    })
    return cleared
  },
  setEndedByHost: (v) => set({ endedByHost: v }),
  setActiveSpeakerId: (id) => set({ activeSpeakerId: id }),
  setLocalMediaState: (state) => set(state),
  setLocalRoleState: (state) => set(state),
}))
