import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { s3 } from '../../shared/lib/storage'
import { enqueueMeetingTranscription } from './transcript.worker'
import { createMeeting, findMeetingBasic, updateMeeting } from './meetings.service'
import { addAttendeeToMeeting } from './meeting-attendees.service'
import { deleteRecording, generateTranscript, updateTranscript } from './meetings-media.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    meeting: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    meetingAttendee: {
      create: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/storage', () => ({
  R2_BUCKET: 'bucket',
  s3: {
    send: vi.fn(),
  },
}))

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi.fn(),
}))

vi.mock('./transcript.worker', () => ({
  enqueueMeetingTranscription: vi.fn(),
}))

vi.mock('../teams/teams.service', () => ({
  getTeamMemberIds: vi.fn(),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    warn: vi.fn(),
  },
}))

describe('meetings recording mutations', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(s3.send).mockResolvedValue({} as never)
    delete process.env.EXTRACTOR_URL
    delete process.env.EXTRACTOR_SHARED_SECRET
  })

  it('clears recording and transcript metadata when deleting a recording', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      recordingStorageKey: 'recordings/old.mp4',
    })
    vi.mocked(prisma.meeting.update).mockResolvedValue({
      id: 'meeting-1',
      recordingStorageKey: null,
      recordingMimeType: null,
      transcript: null,
      keyOutcomes: null,
      transcriptStatus: 'NONE',
    })

    await (deleteRecording as never as (...args: unknown[]) => Promise<unknown>)(
      'meeting-1',
      'owner-1',
      'OWNER',
    )

    expect(s3.send).toHaveBeenCalledOnce()
    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-1' },
      data: {
        recordingStorageKey: null,
        recordingMimeType: null,
        transcript: null,
        keyOutcomes: null,
        transcriptStatus: 'NONE',
        transcriptError: null,
      },
    })
  })

  it('clears recording metadata even when deleting the old recording object fails', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      recordingStorageKey: 'recordings/old.mp4',
    })
    vi.mocked(prisma.meeting.update).mockResolvedValue({
      id: 'meeting-1',
      recordingStorageKey: null,
      recordingMimeType: null,
      transcript: null,
      keyOutcomes: null,
      transcriptStatus: 'NONE',
    })
    vi.mocked(s3.send).mockRejectedValue(new Error('object delete failed'))

    await expect(
      (deleteRecording as never as (...args: unknown[]) => Promise<unknown>)(
        'meeting-1',
        'owner-1',
        'OWNER',
      ),
    ).resolves.toEqual(expect.objectContaining({ recordingStorageKey: null }))

    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-1' },
      data: {
        recordingStorageKey: null,
        recordingMimeType: null,
        transcript: null,
        keyOutcomes: null,
        transcriptStatus: 'NONE',
        transcriptError: null,
      },
    })
  })

  it('does not delete the recording object when clearing metadata fails', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      recordingStorageKey: 'recordings/old.mp4',
    })
    vi.mocked(prisma.meeting.update).mockRejectedValue(new Error('database unavailable'))

    await expect(
      (deleteRecording as never as (...args: unknown[]) => Promise<unknown>)(
        'meeting-1',
        'owner-1',
        'OWNER',
      ),
    ).rejects.toThrow('database unavailable')

    expect(s3.send).not.toHaveBeenCalled()
  })

  it('marks transcript generation failed if enqueue fails after setting processing', async () => {
    process.env.EXTRACTOR_URL = 'http://extractor.test'
    process.env.EXTRACTOR_SHARED_SECRET = 'shared-secret'
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      recordingStorageKey: 'recordings/meeting-1.mp4',
      recordingMimeType: 'video/mp4',
    })
    vi.mocked(prisma.meeting.update).mockResolvedValue({})
    vi.mocked(enqueueMeetingTranscription).mockRejectedValue(new Error('queue unavailable'))

    await expect(generateTranscript('meeting-1')).rejects.toThrow('queue unavailable')

    expect(prisma.meeting.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'meeting-1' },
      data: { transcriptStatus: 'PROCESSING', transcriptError: null },
    })
    expect(prisma.meeting.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'meeting-1' },
      data: { transcriptStatus: 'FAILED', transcriptError: 'queue unavailable' },
    })
  })

  it('does not enqueue another transcription job while one is already processing', async () => {
    process.env.EXTRACTOR_URL = 'http://extractor.test'
    process.env.EXTRACTOR_SHARED_SECRET = 'shared-secret'
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      recordingStorageKey: 'recordings/meeting-1.mp4',
      recordingMimeType: 'video/mp4',
      transcriptStatus: 'PROCESSING',
    })

    const result = await generateTranscript('meeting-1')

    expect(result).toEqual({ transcriptStatus: 'PROCESSING' })
    expect(prisma.meeting.update).not.toHaveBeenCalled()
    expect(enqueueMeetingTranscription).not.toHaveBeenCalled()
  })

  it('scopes BD attendee additions to meetings they can edit', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(null)

    const result = await addAttendeeToMeeting('meeting-1', { userId: 'user-2' }, 'bd-2', 'BD')

    expect(result).toBe('MEETING_NOT_FOUND')
    expect(prisma.meeting.findFirst).toHaveBeenCalledWith({
      where: { id: 'meeting-1', deletedAt: null, createdById: 'bd-2' },
    })
    expect(prisma.meetingAttendee.create).not.toHaveBeenCalled()
  })

  it('scopes BD attendee removals to meetings they can edit', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(null)

    const result = await findMeetingBasic('meeting-1', 'bd-2', 'BD')

    expect(result).toBeNull()
    expect(prisma.meeting.findFirst).toHaveBeenCalledWith({
      where: { id: 'meeting-1', deletedAt: null, createdById: 'bd-2' },
    })
  })

  it('strips NUL bytes from manually updated transcript fields', async () => {
    vi.mocked(prisma.meeting.update).mockResolvedValue({
      id: 'meeting-1',
      transcript: 'Hello transcript',
      keyOutcomes: 'Outcome 1',
      updatedAt: new Date('2026-06-15T08:00:00.000Z'),
    })

    await updateTranscript('meeting-1', 'Hello\u0000 transcript', 'Outcome\u0000 1')

    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-1' },
      data: { transcript: 'Hello transcript', keyOutcomes: 'Outcome 1' },
      select: { id: true, transcript: true, keyOutcomes: true, updatedAt: true },
    })
  })

  it('strips NUL bytes from meeting update text fields before saving', async () => {
    vi.mocked(prisma.meeting.update).mockResolvedValue({
      id: 'meeting-1',
      title: 'Weekly sync',
      transcript: 'Clean transcript',
      keyOutcomes: 'Clean outcome',
    })

    await updateMeeting('meeting-1', {
      title: 'Weekly\u0000 sync',
      meetingLink: 'https://meet.test/\u0000abc',
      recordingLink: 'https://recordings.test/\u0000abc',
      transcript: 'Clean\u0000 transcript',
      keyOutcomes: 'Clean\u0000 outcome',
    })

    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-1' },
      data: {
        title: 'Weekly sync',
        meetingLink: 'https://meet.test/abc',
        recordingLink: 'https://recordings.test/abc',
        transcript: 'Clean transcript',
        keyOutcomes: 'Clean outcome',
      },
      include: expect.any(Object),
    })
  })

  it('replaces and deduplicates attendees during meeting updates', async () => {
    vi.mocked(prisma.meeting.update).mockResolvedValue({ id: 'meeting-1' })

    await updateMeeting('meeting-1', {
      title: 'Client sync',
      attendees: [
        { userId: 'user-1' },
        { userId: 'user-1' },
        { accountContactId: 'contact-1' },
        { accountContactId: 'contact-1' },
        { externalName: ' Guest Name ' },
      ],
    })

    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-1' },
      data: {
        title: 'Client sync',
        attendees: {
          deleteMany: {},
          create: [
            { userId: 'user-1' },
            { accountContactId: 'contact-1' },
            { externalName: 'Guest Name' },
          ],
        },
      },
      include: expect.any(Object),
    })
  })

  it('strips NUL bytes from meeting create text fields before saving', async () => {
    vi.mocked(prisma.meeting.create).mockResolvedValue({
      id: 'meeting-1',
      title: 'Client call',
    })

    await createMeeting(
      {
        title: 'Client\u0000 call',
        startTime: '2026-06-15T08:00:00.000Z',
        endTime: '2026-06-15T08:30:00.000Z',
        platform: 'ZOOM',
        meetingType: 'CLIENT_CALL',
        meetingLink: 'https://meet.test/\u0000abc',
        recordingLink: 'https://recordings.test/\u0000abc',
        transcript: 'Clean\u0000 transcript',
        keyOutcomes: 'Clean\u0000 outcome',
      },
      'owner-1',
    )

    expect(prisma.meeting.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        title: 'Client call',
        meetingLink: 'https://meet.test/abc',
        recordingLink: 'https://recordings.test/abc',
        transcript: 'Clean transcript',
        keyOutcomes: 'Clean outcome',
      }),
      include: expect.any(Object),
    })
  })
})
