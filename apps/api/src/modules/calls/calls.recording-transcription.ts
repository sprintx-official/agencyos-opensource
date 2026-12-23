import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { enqueueMeetingTranscription } from '../meetings/transcript.worker'

function canQueueMeetingTranscription(): boolean {
  return Boolean(process.env.EXTRACTOR_URL && process.env.EXTRACTOR_SHARED_SECRET)
}

export async function startMeetingTranscription(args: {
  meetingId: string
  storageKey: string
}): Promise<void> {
  if (!canQueueMeetingTranscription()) return

  try {
    const claimed = await prisma.meeting.updateMany({
      where: {
        id: args.meetingId,
        recordingStorageKey: args.storageKey,
        transcriptStatus: 'NONE',
      },
      data: { transcriptStatus: 'PROCESSING', transcriptError: null },
    })
    if (claimed.count === 0) return

    await enqueueMeetingTranscription({
      meetingId: args.meetingId,
      storageKey: args.storageKey,
      mimeType: 'video/mp4',
    })
  } catch (err) {
    await prisma.meeting
      .updateMany({
        where: { id: args.meetingId, recordingStorageKey: args.storageKey },
        data: {
          transcriptStatus: 'FAILED',
          transcriptError: err instanceof Error ? err.message : String(err),
        },
      })
      .catch((updateErr: unknown) => {
        logger.warn(
          { err: updateErr, meetingId: args.meetingId },
          'meeting transcript failure status update failed',
        )
      })
    logger.warn({ err, meetingId: args.meetingId }, 'meeting transcript enqueue failed')
  }
}
