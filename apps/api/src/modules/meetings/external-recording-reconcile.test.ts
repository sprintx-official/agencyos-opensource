import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { reconcileExternalRecording } from './external-recording-reconcile'
import { getAttendeeClient } from './external-recording-client'
import { importExternalRecording } from './external-recording-import'
import { claimExternalImportSlot } from './external-recording-import-slots'
import { generateTranscript } from './meetings-media.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    externalMeetingRecording: { updateMany: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() },
    meeting: { findUnique: vi.fn(), updateMany: vi.fn() },
    user: { findFirst: vi.fn() },
  },
}))
vi.mock('./external-recording-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./external-recording-client')>()),
  getAttendeeClient: vi.fn(),
}))
vi.mock('./external-recording-import-slots', () => ({ claimExternalImportSlot: vi.fn() }))
vi.mock('./external-recording-import', () => ({ importExternalRecording: vi.fn() }))
vi.mock('./meetings-media.service', () => ({ generateTranscript: vi.fn() }))

const client = {
  findBot: vi.fn(),
  createBot: vi.fn(),
  getBot: vi.fn(),
  leaveBot: vi.fn(),
  getRecording: vi.fn(),
}
const recording = {
  id: 'attempt',
  meetingId: 'meeting',
  botId: 'bot_test',
  state: 'joined_recording',
  providerState: 'joined_recording',
  stopRequested: false,
  requestedById: 'owner',
  meetingUrl: 'https://zoom.us/j/123456789',
  recordingStorageKey: null,
  importAttempts: 0,
  createdAt: new Date(),
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(claimExternalImportSlot).mockResolvedValue(true)
  vi.mocked(getAttendeeClient).mockReturnValue(client as never)
  vi.mocked(prisma.externalMeetingRecording.updateMany).mockResolvedValue({ count: 1 })
  vi.mocked(prisma.externalMeetingRecording.findUnique).mockResolvedValue(recording as never)
  vi.mocked(prisma.meeting.findUnique).mockResolvedValue({
    id: 'meeting',
    deletedAt: null,
    recordingStorageKey: null,
    actualStartTime: null,
    actualEndTime: null,
    createdById: 'owner',
  } as never)
  vi.mocked(prisma.user.findFirst).mockResolvedValue({ id: 'owner', role: 'OWNER' } as never)
  client.getBot.mockResolvedValue({ id: 'bot_test', state: 'ended', recording_state: 'complete' })
  client.getRecording.mockResolvedValue({ url: 'https://recordings.example.com/file.mp4' })
  vi.mocked(importExternalRecording).mockResolvedValue('recordings/meeting/import.mp4')
  vi.mocked(generateTranscript).mockResolvedValue({ transcriptStatus: 'PROCESSING' })
})

describe('durable external recording reconciliation', () => {
  it('does no remote work when another worker holds the lease', async () => {
    vi.mocked(prisma.externalMeetingRecording.updateMany).mockResolvedValue({ count: 0 })
    await reconcileExternalRecording('attempt')
    expect(client.getBot).not.toHaveBeenCalled()
    expect(importExternalRecording).not.toHaveBeenCalled()
  })

  it('imports completed video before queuing existing transcription', async () => {
    await reconcileExternalRecording('attempt')
    expect(importExternalRecording).toHaveBeenCalledWith(
      expect.objectContaining({ meetingId: 'meeting', actor: { userId: 'owner', role: 'OWNER' } }),
    )
    expect(generateTranscript).toHaveBeenCalledWith('meeting')
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          state: 'completed',
          recordingStorageKey: 'recordings/meeting/import.mp4',
        }),
      }),
    )
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { leaseToken: null, leaseUntil: null } }),
    )
  })

  it('recovers attached recordings after a crash without uploading twice', async () => {
    vi.mocked(prisma.externalMeetingRecording.findUnique).mockResolvedValue({
      ...recording,
      recordingStorageKey: 'recordings/meeting/import.mp4',
    } as never)
    vi.mocked(prisma.meeting.findUnique).mockResolvedValue({
      id: 'meeting',
      deletedAt: null,
      recordingStorageKey: 'recordings/meeting/import.mp4',
      createdById: 'owner',
    } as never)
    await reconcileExternalRecording('attempt')
    expect(importExternalRecording).not.toHaveBeenCalled()
    expect(generateTranscript).toHaveBeenCalledWith('meeting')
  })

  it('does not import over a manually uploaded recording', async () => {
    vi.mocked(prisma.meeting.findUnique).mockResolvedValue({
      id: 'meeting',
      deletedAt: null,
      recordingStorageKey: 'manual.mp4',
      createdById: 'owner',
    } as never)
    await reconcileExternalRecording('attempt')
    expect(importExternalRecording).not.toHaveBeenCalled()
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ state: 'failed' }) }),
    )
  })

  it('recovers ambiguous dispatches by deduplication key instead of creating twice', async () => {
    vi.mocked(prisma.externalMeetingRecording.findUnique).mockResolvedValue({
      ...recording,
      botId: null,
      state: 'requested',
    } as never)
    client.findBot.mockResolvedValue({
      id: 'bot_recovered',
      state: 'joined_recording',
      recording_state: 'in_progress',
    })
    await reconcileExternalRecording('attempt')
    expect(client.createBot).not.toHaveBeenCalled()
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { botId: 'bot_recovered' } }),
    )
  })

  it('stops bots for deleted meetings rather than importing their recordings', async () => {
    vi.mocked(prisma.meeting.findUnique).mockResolvedValue({
      id: 'meeting',
      deletedAt: new Date(),
      recordingStorageKey: null,
    } as never)
    client.getBot.mockResolvedValue({
      id: 'bot_test',
      state: 'joined_recording',
      recording_state: 'in_progress',
    })
    client.leaveBot.mockResolvedValue({ id: 'bot_test', state: 'leaving' })
    await reconcileExternalRecording('attempt')
    expect(client.leaveBot).toHaveBeenCalledWith('bot_test')
    expect(importExternalRecording).not.toHaveBeenCalled()
  })

  it('keeps recording completion successful when transcription is not configured', async () => {
    vi.mocked(generateTranscript).mockResolvedValue('EXTRACTOR_UNAVAILABLE')
    await reconcileExternalRecording('attempt')
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ state: 'completed' }) }),
    )
  })

  it('defers imports when the shared import slots are occupied', async () => {
    vi.mocked(claimExternalImportSlot).mockResolvedValue(false)
    await reconcileExternalRecording('attempt')
    expect(importExternalRecording).not.toHaveBeenCalled()
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { state: 'post_processing' } }),
    )
  })

  it('retries transcription enqueue failures after saving the video', async () => {
    vi.mocked(generateTranscript).mockRejectedValue(new Error('queue offline'))
    await reconcileExternalRecording('attempt')
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          state: 'post_processing',
          recordingStorageKey: 'recordings/meeting/import.mp4',
        }),
      }),
    )
    expect(prisma.externalMeetingRecording.updateMany).not.toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ state: 'completed' }) }),
    )
  })

  it('keeps transient provider errors retryable without forgetting the bot', async () => {
    client.getBot.mockRejectedValue(new Error('private-url-secret'))
    await reconcileExternalRecording('attempt')
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { error: 'Recording service is temporarily unavailable; retrying automatically' },
      }),
    )
    expect(importExternalRecording).not.toHaveBeenCalled()
  })
})
