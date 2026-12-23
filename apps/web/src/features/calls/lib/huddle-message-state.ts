export function getLiveHuddleIdForMessage({
  huddleId,
  endedAt,
  socketLiveHuddleId,
}: {
  huddleId: string
  endedAt?: string | null
  socketLiveHuddleId?: string | null
}): string | null {
  if (endedAt) return null
  if (socketLiveHuddleId && socketLiveHuddleId !== huddleId) return null
  return huddleId
}

export interface HuddleParticipantMeta {
  id: string
  name: string
  avatarUrl?: string | null
}

interface HuddleRecordingMeta {
  meetingId?: string | null
  status?: 'PROCESSING_LIVE' | 'PROCESSING' | 'READY' | 'FAILED' | null
}

interface HuddleMeetingCardMeta {
  meetingId?: string | null
  durationSeconds?: number | null
}

interface HuddleStartedMetadata {
  huddleId: string
  conversationId: string
  endedAt: string | null
  startedAt: string | null
  durationSeconds: number | null
  participantCount: number | null
  participants: HuddleParticipantMeta[]
  meetingId: string | null
  recording: HuddleRecordingMeta | null
  meetingCard: HuddleMeetingCardMeta | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function optionalNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function optionalTimestampString(value: unknown): string | null {
  const timestamp = optionalNonEmptyString(value)
  if (!timestamp) return null
  return Number.isFinite(Date.parse(timestamp)) ? timestamp : null
}

function optionalFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

function optionalDurationSeconds(value: unknown): number | null {
  const seconds = optionalFiniteNumber(value)
  return seconds === null ? null : Math.round(seconds)
}

function optionalNonNegativeInteger(value: unknown): number | null {
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    Number.isInteger(value)
    ? value
    : null
}

function normalizeParticipant(value: unknown): HuddleParticipantMeta | null {
  if (!isRecord(value)) return null
  const id = nonEmptyString(value.id)
  const name = nonEmptyString(value.name)
  if (!id || !name) return null
  return {
    id,
    name,
    avatarUrl: optionalString(value.avatarUrl),
  }
}

function normalizeRecording(value: unknown): HuddleRecordingMeta | null {
  if (!isRecord(value)) return null
  const status =
    value.status === 'PROCESSING_LIVE' ||
    value.status === 'PROCESSING' ||
    value.status === 'READY' ||
    value.status === 'FAILED'
      ? value.status
      : null
  const meetingId = optionalNonEmptyString(value.meetingId)
  if (!status && !meetingId) return null
  return { status, meetingId }
}

function normalizeMeetingCard(value: unknown): HuddleMeetingCardMeta | null {
  if (!isRecord(value)) return null
  const meetingId = optionalNonEmptyString(value.meetingId)
  const durationSeconds = optionalDurationSeconds(value.durationSeconds)
  if (!meetingId && durationSeconds === null) return null
  return { meetingId, durationSeconds }
}

export function normalizeHuddleStartedMetadata(value: unknown): HuddleStartedMetadata | null {
  if (!isRecord(value)) return null
  const huddleId = nonEmptyString(value.huddleId)
  const conversationId = nonEmptyString(value.conversationId)
  if (!huddleId || !conversationId) return null

  return {
    huddleId,
    conversationId,
    endedAt: optionalTimestampString(value.endedAt),
    startedAt: optionalTimestampString(value.startedAt),
    durationSeconds: optionalDurationSeconds(value.durationSeconds),
    participantCount: optionalNonNegativeInteger(value.participantCount),
    participants: Array.isArray(value.participants)
      ? value.participants.map(normalizeParticipant).filter((p): p is HuddleParticipantMeta => !!p)
      : [],
    meetingId: optionalNonEmptyString(value.meetingId),
    recording: normalizeRecording(value.recording),
    meetingCard: normalizeMeetingCard(value.meetingCard),
  }
}
