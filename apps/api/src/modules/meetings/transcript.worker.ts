import type { Job, JobWithMetadata } from 'pg-boss'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getBoss } from '../file-intelligence/queue'
import { extractorClient } from '../file-intelligence/extractor-client'
import { getBundleObjectText } from '../file-intelligence/r2-bundle'

const QUEUE = 'meeting.transcribe'
const MAX_ATTEMPTS = 3
// Long Whisper runs take minutes; keep the pg-boss job alive past that.
const JOB_EXPIRE_SECONDS = 6 * 60 * 60

interface MeetingTranscribeJob {
  meetingId: string
  storageKey: string
  mimeType: string
}

// Namespaced so the meeting's Whisper bundle never collides with attachment bundles.
const bundleId = (meetingId: string) => `meeting-${meetingId}`

// Initial prompt biases Whisper toward names and jargon; keep it short, it shares the token budget.
const MAX_INITIAL_PROMPT_CHARS = 400

async function buildInitialPrompt(meetingId: string): Promise<string | undefined> {
  const attendees = await prisma.meetingAttendee.findMany({
    where: { meetingId },
    include: {
      user: { select: { firstName: true, lastName: true } },
      accountContact: { select: { name: true } },
    },
  })
  const names = new Set<string>()
  for (const a of attendees) {
    const name = a.user
      ? `${a.user.firstName} ${a.user.lastName}`.trim()
      : (a.accountContact?.name ?? a.externalName)
    if (name) names.add(name)
  }
  const vocabulary = (process.env.MEETING_TRANSCRIPT_VOCABULARY ?? '')
    .split(',')
    .map((term) => term.trim())
    .filter(Boolean)

  const terms = [...names, ...vocabulary]
  if (terms.length === 0) return undefined

  const prefix = 'Meeting attendees and terms: '
  const included: string[] = []
  let length = prefix.length + 1 // +1 for the trailing period
  for (const term of terms) {
    const addedLength = term.length + (included.length > 0 ? 2 : 0) // ", " separator
    if (length + addedLength > MAX_INITIAL_PROMPT_CHARS) break
    included.push(term)
    length += addedLength
  }
  if (included.length === 0) return undefined

  return `${prefix}${included.join(', ')}.`
}

function isFinalAttempt(job: Job<MeetingTranscribeJob> | JobWithMetadata<MeetingTranscribeJob>) {
  const maybeMeta = job as Partial<JobWithMetadata<MeetingTranscribeJob>>
  if (typeof maybeMeta.retryCount !== 'number' || typeof maybeMeta.retryLimit !== 'number') {
    return true
  }
  return maybeMeta.retryCount >= maybeMeta.retryLimit
}

async function updateMeetingTranscriptIfCurrent(
  meetingId: string,
  storageKey: string,
  data: {
    transcript?: string
    transcriptStatus: 'PROCESSING' | 'READY' | 'FAILED'
    transcriptError?: string | null
  },
) {
  return prisma.meeting.updateMany({
    where: { id: meetingId, recordingStorageKey: storageKey },
    data,
  })
}

export async function handleMeetingTranscriptJob(
  job: Job<MeetingTranscribeJob> | JobWithMetadata<MeetingTranscribeJob>,
): Promise<void> {
  const { meetingId, storageKey, mimeType } = job.data
  const bid = bundleId(meetingId)
  logger.info({ meetingId, bid }, 'meeting transcription starting')
  const processing = await updateMeetingTranscriptIfCurrent(meetingId, storageKey, {
    transcriptStatus: 'PROCESSING',
    transcriptError: null,
  })
  if (processing.count === 0) {
    logger.info({ meetingId, storageKey }, 'meeting transcription skipped for stale recording')
    return
  }

  try {
    const initialPrompt = await buildInitialPrompt(meetingId)
    const result = await extractorClient.extract({
      attachmentId: bid,
      storageKey,
      mimeType,
      jobId: `pgboss-${bid}`,
      options: initialPrompt ? { initialPrompt } : undefined,
    })
    const manifest = (result.manifest ?? {}) as Record<string, unknown>
    const path =
      typeof manifest.transcript === 'string'
        ? manifest.transcript
        : typeof manifest.main === 'string'
          ? manifest.main
          : 'transcript.md'
    // null = read error/overflow → fail; "" = silent recording (valid empty transcript).
    const text = await getBundleObjectText(bid, path)
    if (text === null) throw new Error('transcript bundle unreadable')

    const sanitizedText = text.replaceAll('\u0000', '')

    const ready = await updateMeetingTranscriptIfCurrent(meetingId, storageKey, {
      transcript: sanitizedText,
      transcriptStatus: 'READY',
      transcriptError: null,
    })
    if (ready.count === 0) {
      logger.info({ meetingId, storageKey }, 'meeting transcript discarded for stale recording')
      return
    }
    logger.info({ meetingId, chars: sanitizedText.length }, 'meeting transcript generated')
  } catch (err) {
    logger.error({ err, meetingId }, 'meeting transcription failed')
    if (isFinalAttempt(job)) {
      await updateMeetingTranscriptIfCurrent(meetingId, storageKey, {
        transcriptStatus: 'FAILED',
        transcriptError: err instanceof Error ? err.message : String(err),
      }).catch(() => {})
    }
    throw err // let pg-boss retry per policy
  }
}

export async function startMeetingTranscriptWorker(): Promise<void> {
  const boss = await getBoss()
  await boss.createQueue(QUEUE)
  await boss.work<MeetingTranscribeJob>(
    QUEUE,
    { batchSize: 1, includeMetadata: true },
    async (jobs) => {
      for (const job of jobs) await handleMeetingTranscriptJob(job)
    },
  )
  logger.info({ queue: QUEUE }, 'meeting transcript worker registered')
}

export async function enqueueMeetingTranscription(args: MeetingTranscribeJob): Promise<void> {
  if (!process.env.EXTRACTOR_URL || !process.env.EXTRACTOR_SHARED_SECRET) return
  const boss = await getBoss()
  await boss.send(QUEUE, args, {
    priority: 10,
    retryLimit: MAX_ATTEMPTS - 1,
    retryDelay: 60,
    retryBackoff: true,
    expireInSeconds: JOB_EXPIRE_SECONDS,
    // One in-flight job per recording; a replacement upload must not dedupe behind the old one.
    singletonKey: `${args.meetingId}:${args.storageKey}`,
  })
}
