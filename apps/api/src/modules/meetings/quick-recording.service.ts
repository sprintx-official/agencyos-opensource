import { isBdEquivalent, type QuickMeetingRecordingResponse } from '@agencyos/types'
import { quickMeetingRecordingSchema } from '@agencyos/validation'
import type { Meeting, ExternalMeetingRecording } from '@prisma/client'
import { externalRecordingEnabled, ExternalRecordingError } from './external-recording-client'
import { assertRecordingCapacity, withRecordingAdmission } from './external-recording-capacity'
import { recordingResponse, type RecordingActor } from './external-recording.service'

type RecordedMeeting = Meeting & { externalRecording: ExternalMeetingRecording | null }

export async function startQuickRecording(
  input: { meetingLink: string; requestId: string },
  actor: RecordingActor,
): Promise<QuickMeetingRecordingResponse> {
  if (actor.role !== 'OWNER' && !isBdEquivalent(actor.role)) {
    throw new ExternalRecordingError('FORBIDDEN', 'You cannot manage meeting recordings', 403)
  }
  if (!externalRecordingEnabled()) {
    throw new ExternalRecordingError(
      'RECORDER_DISABLED',
      'External meeting recording is not configured',
      503,
    )
  }
  const parsed = quickMeetingRecordingSchema.safeParse(input)
  if (!parsed.success) {
    throw new ExternalRecordingError(
      'INVALID_MEETING_LINK',
      'Paste a valid Google Meet, Zoom, or Teams join link',
      400,
    )
  }
  const { platform, meetingLink, requestId } = parsed.data
  const names = { GOOGLE_MEET: 'Google Meet', ZOOM: 'Zoom', TEAMS: 'Teams' }
  const startTime = new Date()
  const meeting: RecordedMeeting = await withRecordingAdmission(async (tx) => {
    const existing = await tx.meeting.findFirst({
      where: { id: requestId },
      include: { externalRecording: true },
    })
    if (existing) {
      if (
        existing.deletedAt ||
        existing.createdById !== actor.userId ||
        existing.meetingLink !== meetingLink ||
        existing.platform !== platform ||
        !existing.externalRecording
      ) {
        throw new ExternalRecordingError(
          'REQUEST_CONFLICT',
          'This recording request is already in use. Paste the link again to start a new request.',
          409,
        )
      }
      return existing
    }
    await assertRecordingCapacity(tx)
    return tx.meeting.create({
      data: {
        id: requestId,
        title: `${names[platform]} recording`,
        platform,
        meetingLink,
        meetingType: 'OTHER',
        startTime,
        endTime: new Date(startTime.getTime() + 60 * 60 * 1000),
        actualStartTime: startTime,
        createdById: actor.userId,
        externalRecording: { create: { meetingUrl: meetingLink, requestedById: actor.userId } },
      },
      include: { externalRecording: true },
    })
  }).catch((error: unknown) => {
    if ((error as { code?: string }).code === 'P2002') {
      throw new ExternalRecordingError(
        'REQUEST_CONFLICT',
        'This recording request is already in use. Paste the link again to start a new request.',
        409,
      )
    }
    throw error
  })
  return {
    ...recordingResponse(meeting.externalRecording),
    meeting: { id: meeting.id, title: meeting.title, platform, meetingLink },
  }
}
