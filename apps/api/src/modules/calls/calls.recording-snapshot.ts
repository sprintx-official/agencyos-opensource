import { prisma } from '../../shared/lib/prisma'
import { isRecordingClaimId } from './calls.recording-shared'

export type HuddleRecordingSnapshot =
  | {
      status: 'recording'
      meetingId: string
      startedById?: string
      meetingOwnerId: string | null
      stoppable: boolean
      startedAt: string | null
    }
  | { status: 'ready'; meetingId: string }
  | null

interface RecordingSnapshotSource {
  id: string
  conversationId: string
  meetingId?: string | null
  recordingEgressId?: string | null
  startedById?: string
  meetingRecordingStorageKey?: string | null
  meetingCreatedById?: string | null
}

function getHuddleRecordingSnapshot(huddle: RecordingSnapshotSource): HuddleRecordingSnapshot {
  if (!huddle.meetingId) return null
  if (huddle.recordingEgressId && !isRecordingClaimId(huddle.recordingEgressId)) {
    return {
      status: 'recording',
      meetingId: huddle.meetingId,
      startedById: huddle.startedById,
      meetingOwnerId: huddle.meetingCreatedById ?? null,
      stoppable: true,
      startedAt: null,
    }
  }
  if (!huddle.recordingEgressId && huddle.meetingRecordingStorageKey) {
    return { status: 'ready', meetingId: huddle.meetingId }
  }
  return null
}

async function findRecordingStartedAt(
  conversationId: string,
  huddleId: string,
): Promise<string | null> {
  const message = await prisma.message.findFirst({
    where: {
      conversationId,
      messageType: 'HUDDLE_STARTED',
      metadata: { path: ['huddleId'], equals: huddleId },
    },
    orderBy: { sentAt: 'desc' },
    select: { metadata: true },
  })
  const metadata = message?.metadata
  if (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata)) return null
  const recording = (metadata as Record<string, unknown>).recording
  if (typeof recording !== 'object' || recording === null || Array.isArray(recording)) return null
  const startedAt = (recording as Record<string, unknown>).startedAt
  return typeof startedAt === 'string' ? startedAt : null
}

export async function resolveRecordingSnapshot(
  huddle: RecordingSnapshotSource,
): Promise<HuddleRecordingSnapshot> {
  const snapshot = getHuddleRecordingSnapshot(huddle)
  if (snapshot?.status !== 'recording') return snapshot
  const startedAt = await findRecordingStartedAt(huddle.conversationId, huddle.id)
  return { ...snapshot, startedAt }
}
