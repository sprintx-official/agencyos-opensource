import type { HuddleRecordingSnapshot } from '../api/huddle-client'
import type { RecordingState } from '../store/huddle-store'

type RecordingSnapshotObject = {
  status?: unknown
  meetingId: string
  startedById?: unknown
  meetingOwnerId?: unknown
  stoppable?: unknown
  startedAt?: unknown
}

function hasMeetingId(value: unknown): value is RecordingSnapshotObject {
  return (
    typeof value === 'object' &&
    value !== null &&
    'meetingId' in value &&
    typeof value.meetingId === 'string' &&
    value.meetingId.length > 0
  )
}

export function recordingStartedAtMs(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}

export function recordingStateFromSnapshot(
  snapshot: HuddleRecordingSnapshot | unknown,
): RecordingState {
  if (!snapshot || typeof snapshot !== 'object' || !hasMeetingId(snapshot)) {
    return { status: 'idle' }
  }
  if (snapshot.status === 'recording') {
    return {
      status: 'recording',
      meetingId: snapshot.meetingId,
      startedById: typeof snapshot.startedById === 'string' ? snapshot.startedById : undefined,
      meetingOwnerId: typeof snapshot.meetingOwnerId === 'string' ? snapshot.meetingOwnerId : null,
      stoppable: snapshot.stoppable !== false,
      startedAt: recordingStartedAtMs(snapshot.startedAt),
    }
  }
  if (snapshot.status === 'ready') return { status: 'ready', meetingId: snapshot.meetingId }
  return { status: 'idle' }
}

export function canStopRecordingForUser(input: {
  userId?: string | null
  role?: string | null
  meetingOwnerId?: string | null
  stoppable?: boolean
}): boolean {
  if (input.stoppable === false) return false
  if (input.role === 'HR' || input.role === 'OWNER') return true
  return Boolean(input.meetingOwnerId && input.userId === input.meetingOwnerId)
}

export function canShowRecordingControl(args: {
  recordingStatus: RecordingState['status']
  isHuddleStarter: boolean
  isAdmin: boolean
  canStop: boolean
}): boolean {
  if (args.recordingStatus === 'processing' || args.recordingStatus === 'ready') return false
  if (args.recordingStatus === 'recording') return args.canStop
  return args.isHuddleStarter || args.isAdmin
}
