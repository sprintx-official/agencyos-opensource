import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getBoss } from '../file-intelligence/queue'
import { extractorClient } from '../file-intelligence/extractor-client'
import { getBundleObjectText } from '../file-intelligence/r2-bundle'
import { enqueueMeetingTranscription, handleMeetingTranscriptJob } from './transcript.worker'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    meeting: {
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    meetingAttendee: {
      findMany: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    error: vi.fn(),
    info: vi.fn(),
  },
}))

vi.mock('../file-intelligence/queue', () => ({
  getBoss: vi.fn(),
}))

vi.mock('../file-intelligence/extractor-client', () => ({
  extractorClient: {
    extract: vi.fn(),
  },
}))

vi.mock('../file-intelligence/r2-bundle', () => ({
  getBundleObjectText: vi.fn(),
}))

function job(retryCount: number, retryLimit: number) {
  return {
    id: 'job-1',
    name: 'meeting.transcribe',
    expireInSeconds: 60,
    retryCount,
    retryLimit,
    data: {
      meetingId: 'meeting-1',
      storageKey: 'recordings/meeting-1.mp4',
      mimeType: 'video/mp4',
    },
  }
}

describe('handleMeetingTranscriptJob retry status', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.meeting.update).mockResolvedValue({})
    vi.mocked(prisma.meeting.updateMany).mockResolvedValue({ count: 1 })
    vi.mocked(prisma.meetingAttendee.findMany).mockResolvedValue([])
    vi.mocked(extractorClient.extract).mockRejectedValue(new Error('extractor unavailable'))
  })

  it('keeps status processing when pg-boss will retry the transcript job', async () => {
    await expect(handleMeetingTranscriptJob(job(0, 2) as never)).rejects.toThrow(
      'extractor unavailable',
    )

    expect(prisma.meeting.updateMany).toHaveBeenCalledTimes(1)
    expect(prisma.meeting.updateMany).toHaveBeenCalledWith({
      where: { id: 'meeting-1', recordingStorageKey: 'recordings/meeting-1.mp4' },
      data: { transcriptStatus: 'PROCESSING', transcriptError: null },
    })
  })

  it('marks status failed on the final pg-boss transcript attempt', async () => {
    await expect(handleMeetingTranscriptJob(job(2, 2) as never)).rejects.toThrow(
      'extractor unavailable',
    )

    expect(prisma.meeting.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: 'meeting-1', recordingStorageKey: 'recordings/meeting-1.mp4' },
      data: { transcriptStatus: 'FAILED', transcriptError: 'extractor unavailable' },
    })
  })

  it('strips NUL bytes from generated transcript text before storing it', async () => {
    vi.mocked(extractorClient.extract).mockResolvedValue({
      extractor: 'ffmpeg-whisper',
      extractor_ver: 'test',
      pages: null,
      duration_sec: 60,
      word_count: 3,
      detected_lang: 'en',
      detected_lang_conf: 0.99,
      manifest: { transcript: 'transcript.md' },
      bundle_root: 'bundles/meeting-meeting-1/',
    })
    vi.mocked(getBundleObjectText).mockResolvedValue('Hello\u0000 from\u0000 transcript')

    await handleMeetingTranscriptJob(job(0, 2) as never)

    expect(prisma.meeting.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: 'meeting-1', recordingStorageKey: 'recordings/meeting-1.mp4' },
      data: {
        transcript: 'Hello from transcript',
        transcriptStatus: 'READY',
        transcriptError: null,
      },
    })
  })

  it('does not store a transcript when the recording was replaced while the job was running', async () => {
    vi.mocked(extractorClient.extract).mockResolvedValue({
      extractor: 'ffmpeg-whisper',
      extractor_ver: 'test',
      pages: null,
      duration_sec: 60,
      word_count: 3,
      detected_lang: 'en',
      detected_lang_conf: 0.99,
      manifest: { transcript: 'transcript.md' },
      bundle_root: 'bundles/meeting-meeting-1/',
    })
    vi.mocked(getBundleObjectText).mockResolvedValue('Transcript from old recording')
    vi.mocked(prisma.meeting.updateMany)
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 })

    await handleMeetingTranscriptJob(job(0, 2) as never)

    expect(prisma.meeting.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: 'meeting-1', recordingStorageKey: 'recordings/meeting-1.mp4' },
      data: {
        transcript: 'Transcript from old recording',
        transcriptStatus: 'READY',
        transcriptError: null,
      },
    })
    expect(prisma.meeting.update).not.toHaveBeenCalled()
  })
})

describe('enqueueMeetingTranscription', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('EXTRACTOR_URL', 'http://extractor.test')
    vi.stubEnv('EXTRACTOR_SHARED_SECRET', 'shared-secret')
  })

  it('dedupes transcript jobs by meeting and recording key', async () => {
    const send = vi.fn(async () => 'job-1')
    vi.mocked(getBoss).mockResolvedValue({ send } as never)

    await enqueueMeetingTranscription({
      meetingId: 'meeting-1',
      storageKey: 'recordings/new-recording.mp4',
      mimeType: 'video/mp4',
    })

    expect(send).toHaveBeenCalledWith(
      'meeting.transcribe',
      {
        meetingId: 'meeting-1',
        storageKey: 'recordings/new-recording.mp4',
        mimeType: 'video/mp4',
      },
      expect.objectContaining({
        singletonKey: 'meeting-1:recordings/new-recording.mp4',
      }),
    )
  })
})
