import { customRoleAllows } from '@/shared/lib/access'
import { isTeamMember } from '@/shared/lib/role-access'
import type {
  CallIncomingEvent,
  CallVideoBackgroundPreference,
  HuddleRecipientView,
} from '@agencyos/types'
import { api, API_BASE_URL } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'

interface HuddleJoinResponse {
  huddle: {
    id: string
    conversationId: string
    livekitRoom: string
    startedById: string
    startedAt: string
    meetingId?: string | null
  }
  token: string
  livekitUrl: string
  recording: HuddleRecordingSnapshot
}

interface HuddleTokenResponse {
  token: string
  livekitUrl: string
  recording: HuddleRecordingSnapshot
}

export type HuddleRecordingSnapshot =
  | {
      status: 'recording'
      meetingId: string
      startedById?: string
      meetingOwnerId: string | null
      stoppable: boolean
      startedAt?: string | null
    }
  | { status: 'ready'; meetingId: string }
  | null

interface PlaybackUrlResponse {
  url: string
}

interface HuddleEligibleMember {
  userId: string
  name: string
  avatarUrl: string | null
}

export async function getVideoBackgroundPreference(): Promise<CallVideoBackgroundPreference | null> {
  if (!customRoleAllows('/conversations')) return null
  const res = await api.get<{ preference: CallVideoBackgroundPreference | null }>(
    '/calls/preferences/video-background',
  )
  return res.data.preference
}

export async function saveVideoBackgroundPreference(
  preference: CallVideoBackgroundPreference,
): Promise<CallVideoBackgroundPreference> {
  const res = await api.put<{ preference: CallVideoBackgroundPreference }>(
    '/calls/preferences/video-background',
    { preference },
  )
  return res.data.preference
}

export async function getIncomingHuddles(): Promise<CallIncomingEvent[]> {
  if (!isTeamMember(useAuthStore.getState().user?.role)) return []
  if (!customRoleAllows('/conversations')) return []
  const res = await api.get<{ huddles: CallIncomingEvent[] }>('/calls/incoming')
  return res.data.huddles
}

export async function declineHuddle(huddleId: string): Promise<void> {
  await api.post(`/calls/${huddleId}/decline`)
}

export async function getHuddleRecipients(huddleId: string): Promise<HuddleRecipientView[]> {
  const res = await api.get<{ recipients: HuddleRecipientView[] }>(`/calls/${huddleId}/recipients`)
  return res.data.recipients
}

export async function getHuddleEligibleMembers(huddleId: string): Promise<HuddleEligibleMember[]> {
  const res = await api.get<{ members: HuddleEligibleMember[] }>(`/calls/${huddleId}/members`)
  return res.data.members
}

export async function ringHuddleMember(huddleId: string, userId: string): Promise<void> {
  await api.post(`/calls/${huddleId}/ring`, { userId })
}

export async function joinHuddle(
  conversationId: string,
  huddleId?: string,
): Promise<HuddleJoinResponse> {
  const res = await api.post<HuddleJoinResponse>('/calls/join', { conversationId, huddleId })
  return res.data
}

export async function refreshHuddleToken(huddleId: string): Promise<HuddleTokenResponse> {
  const res = await api.post<HuddleTokenResponse>(`/calls/${huddleId}/token`)
  return res.data
}

export async function confirmHuddleJoined(huddleId: string): Promise<void> {
  await api.post(`/calls/${huddleId}/joined`)
}

export async function leaveHuddle(huddleId: string): Promise<void> {
  await api.post(`/calls/${huddleId}/leave`)
}

export async function endHuddleForEveryone(huddleId: string): Promise<void> {
  await api.post(`/calls/${huddleId}/end`)
}

export function beaconLeaveHuddle(huddleId: string): void {
  const token = useAuthStore.getState().accessToken
  try {
    void fetch(`${API_BASE_URL}/calls/${huddleId}/leave`, {
      method: 'POST',
      keepalive: true,
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
  } catch {
    void 0
  }
}

export async function startRecording(huddleId: string): Promise<void> {
  await api.post(`/calls/${huddleId}/recording`)
}

export async function stopRecording(huddleId: string): Promise<void> {
  await api.post(`/calls/${huddleId}/recording/stop`)
}

export async function getPlaybackUrl(huddleId: string): Promise<PlaybackUrlResponse> {
  const res = await api.get<PlaybackUrlResponse>(`/calls/${huddleId}/recording/playback`)
  return res.data
}

export async function muteParticipant(
  huddleId: string,
  userId: string,
): Promise<{ muted: boolean }> {
  const res = await api.post<{ muted: boolean }>(`/calls/${huddleId}/participants/${userId}/mute`)
  return res.data
}

export async function removeParticipant(huddleId: string, userId: string): Promise<void> {
  await api.post(`/calls/${huddleId}/participants/${userId}/remove`)
}
