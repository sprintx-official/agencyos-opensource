import type { Prisma } from '@prisma/client'
import type { RecorderAvailability } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { externalRecordingEnabled, ExternalRecordingError } from './external-recording-client'

const occupiedStates = [
  'requested',
  'joining',
  'waiting_room',
  'joined_not_recording',
  'joined_recording',
  'joined_recording_paused',
  'joined_recording_permission_denied',
  'leaving',
]

function recordingLimit() {
  const configured = process.env.ATTENDEE_MAX_CONCURRENT_BOTS ?? '1'
  const limit = Number(configured)
  if (!/^\d+$/.test(configured) || !Number.isSafeInteger(limit) || limit < 1) {
    throw new ExternalRecordingError(
      'RECORDER_CONFIG',
      'Recording capacity is not configured correctly',
      503,
    )
  }
  return limit
}

export async function getRecordingAvailability(
  db: Pick<Prisma.TransactionClient, 'externalMeetingRecording'> = prisma,
): Promise<RecorderAvailability> {
  const enabled = externalRecordingEnabled()
  const limit = recordingLimit()
  const active = enabled
    ? await db.externalMeetingRecording.count({ where: { state: { in: occupiedStates } } })
    : 0
  return { enabled, busy: active >= limit, active, limit }
}

export async function assertRecordingCapacity(tx: Prisma.TransactionClient) {
  if ((await getRecordingAvailability(tx)).busy) {
    throw new ExternalRecordingError(
      'RECORDER_BUSY',
      'Recording bot is busy with another meeting. Try again when it finishes.',
      409,
    )
  }
}

export async function withRecordingAdmission<T>(
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(731804262)`
    return work(tx)
  })
}
