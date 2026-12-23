import { EgressStatus } from '@livekit/protocol'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { enqueueAttachmentExtraction } from '../file-intelligence/worker'
import { finalizeRecording } from './calls.recording-finalize.service'
import {
  applyRecordingMockDefaults,
  completeEgress,
  finalizeHuddle,
  mockFinalizeReadyDeps,
  mockRecordingMessage,
  RECORDING_ATTACHMENT,
} from './calls.recording.test-support'

const mocks = vi.hoisted(() => ({
  getEgressInfo: vi.fn(),
  isParticipantInRoom: vi.fn(),
  openHuddleSession: vi.fn(),
  stopEgress: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => {
  const prismaMock = {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(async (callback: (tx: unknown) => unknown) => callback(prismaMock)),
    huddle: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    huddleSession: { findMany: vi.fn() },
    meetingAttendee: { deleteMany: vi.fn(), createMany: vi.fn() },
    meeting: { update: vi.fn(), updateMany: vi.fn(), findFirst: vi.fn() },
    message: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    attachment: { findFirst: vi.fn(), create: vi.fn() },
  }
  return { prisma: prismaMock }
})

vi.mock('../../shared/lib/conversation-access', () => ({ checkConversationAccess: vi.fn() }))
vi.mock('./calls.livekit-client', () => ({
  getEgressInfo: mocks.getEgressInfo,
  isParticipantInRoom: mocks.isParticipantInRoom,
  stopEgress: mocks.stopEgress,
}))
vi.mock('./calls.huddle-state', () => ({
  ensureHuddleStartedMessage: vi.fn(async () => ({
    created: true,
    message: { id: 'message-1', serverSeq: 10n, updatedSeq: 10n, metadata: {} },
  })),
}))
vi.mock('../chat-sync/seq', () => ({
  nextSeq: vi.fn(async () => 1n),
  bumpUpdatedSeq: vi.fn(async () => 1n),
}))
vi.mock('../file-intelligence/worker', () => ({ enqueueAttachmentExtraction: vi.fn() }))
vi.mock('../meetings/transcript.worker', () => ({ enqueueMeetingTranscription: vi.fn() }))
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: vi.fn(async (value) => value) }))
vi.mock('../../shared/socket/index', () => ({ getIO: () => ({ to: () => ({ emit: vi.fn() }) }) }))
vi.mock('../../shared/socket/conversation-message-shared', () => ({ MESSAGE_INCLUDE: {} }))
vi.mock('../../shared/socket/conversation-broadcast', () => ({
  getConversationTeamMemberIds: vi.fn(),
}))
vi.mock('../notifications/notification-dispatcher', () => ({ dispatch: vi.fn() }))
vi.mock('./calls.service', () => ({
  CallsAuthError: class CallsAuthError extends Error {},
  CallsNotFoundError: class CallsNotFoundError extends Error {},
  openHuddleSession: mocks.openHuddleSession,
}))
vi.mock('../../shared/lib/logger', () => ({
  logger: { debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}))

const originalExtractorUrl = process.env.EXTRACTOR_URL
const originalExtractorSecret = process.env.EXTRACTOR_SHARED_SECRET

describe('calls recording finalize — failure and retry', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyRecordingMockDefaults()
    delete process.env.EXTRACTOR_URL
    delete process.env.EXTRACTOR_SHARED_SECRET
  })

  afterAll(() => {
    if (originalExtractorUrl === undefined) delete process.env.EXTRACTOR_URL
    else process.env.EXTRACTOR_URL = originalExtractorUrl
    if (originalExtractorSecret === undefined) delete process.env.EXTRACTOR_SHARED_SECRET
    else process.env.EXTRACTOR_SHARED_SECRET = originalExtractorSecret
  })

  it('marks recording failed when LiveKit completes without a file output', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    mockRecordingMessage({
      id: 'message-1',
      metadata: {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        recording: { meetingId: 'meeting-1', status: 'PROCESSING_LIVE' },
      },
    })
    vi.mocked(prisma.message.update).mockResolvedValue({} as never)

    await finalizeRecording(completeEgress({ fileResults: [] }) as never)

    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', recordingEgressId: 'egress-1' },
      data: { recordingEgressId: null },
    })
    expect(prisma.huddle.update).toHaveBeenCalledWith({
      where: { id: 'huddle-1' },
      data: { meetingId: null },
    })
    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-1' },
      data: { deletedAt: expect.any(Date) },
    })
    expect(prisma.message.update).toHaveBeenCalledWith({
      where: { id: 'message-1' },
      data: {
        metadata: {
          huddleId: 'huddle-1',
          conversationId: 'conversation-1',
          recording: { meetingId: 'meeting-1', status: 'FAILED' },
        },
        updatedSeq: 1n,
      },
      include: {},
    })
    expect(prisma.meeting.updateMany).not.toHaveBeenCalled()
  })

  it('keeps the egress claim and meeting linkage while a fresh egress failure can still be retried', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    mockRecordingMessage({
      id: 'message-1',
      metadata: {
        huddleId: 'huddle-1',
        recording: { meetingId: 'meeting-1', status: 'PROCESSING' },
      },
    })

    await finalizeRecording(
      completeEgress({
        status: EgressStatus.EGRESS_ABORTED,
        fileResults: [],
        endedAt: BigInt(Date.now()) * 1_000_000n,
      }) as never,
    )

    expect(prisma.huddle.updateMany).not.toHaveBeenCalled()
    expect(prisma.huddle.update).not.toHaveBeenCalled()
    expect(prisma.meeting.update).not.toHaveBeenCalled()
    expect(prisma.message.update).not.toHaveBeenCalled()
  })

  it('finalizes the uploaded file when the egress ended with a non-clean status', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    mockRecordingMessage({
      id: 'message-1',
      metadata: {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        recording: { meetingId: 'meeting-1', status: 'PROCESSING' },
      },
    })
    mockFinalizeReadyDeps()

    await finalizeRecording(
      completeEgress({
        status: EgressStatus.EGRESS_ABORTED,
        endedAt: BigInt(Date.now()) * 1_000_000n,
      }) as never,
    )

    expect(prisma.meeting.updateMany).toHaveBeenCalledWith({
      where: { id: 'meeting-1', recordingStorageKey: null },
      data: expect.objectContaining({ recordingStorageKey: 'recordings/meeting-1.mp4' }),
    })
    expect(prisma.huddle.update).not.toHaveBeenCalled()
  })

  it('treats a zero-byte egress file as unusable and keeps it for retry', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    mockRecordingMessage({
      id: 'message-1',
      metadata: {
        huddleId: 'huddle-1',
        recording: { meetingId: 'meeting-1', status: 'PROCESSING' },
      },
    })

    await finalizeRecording(
      completeEgress({
        status: EgressStatus.EGRESS_ABORTED,
        fileResults: [{ filename: 'meeting-1.mp4', size: 0n, duration: 0n }],
        endedAt: BigInt(Date.now()) * 1_000_000n,
      }) as never,
    )

    expect(prisma.meeting.updateMany).not.toHaveBeenCalled()
    expect(prisma.huddle.updateMany).not.toHaveBeenCalled()
    expect(prisma.message.update).not.toHaveBeenCalled()
  })

  it('keeps generated scheduled meetings attached when recording finalization fails', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(
      finalizeHuddle({ meeting: { scheduleId: 'schedule-1' } }) as never,
    )
    mockRecordingMessage({
      id: 'message-1',
      metadata: {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        recording: { meetingId: 'meeting-1', status: 'PROCESSING_LIVE' },
      },
    })
    vi.mocked(prisma.message.update).mockResolvedValue({} as never)

    await finalizeRecording(completeEgress({ fileResults: [] }) as never)

    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', recordingEgressId: 'egress-1' },
      data: { recordingEgressId: null },
    })
    expect(prisma.huddle.update).not.toHaveBeenCalled()
    expect(prisma.meeting.update).not.toHaveBeenCalled()
    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          metadata: {
            huddleId: 'huddle-1',
            conversationId: 'conversation-1',
            recording: { meetingId: 'meeting-1', status: 'FAILED' },
          },
          updatedSeq: 1n,
        },
      }),
    )
  })

  it('keeps the egress linked for retry when failed metadata update fails', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    mockRecordingMessage({
      id: 'message-1',
      metadata: {
        huddleId: 'huddle-1',
        recording: { meetingId: 'meeting-1', status: 'PROCESSING_LIVE' },
      },
    })
    vi.mocked(prisma.message.update).mockRejectedValue(new Error('message update failed'))

    await expect(finalizeRecording(completeEgress({ fileResults: [] }) as never)).rejects.toThrow(
      'message update failed',
    )

    expect(prisma.huddle.update).not.toHaveBeenCalled()
    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', recordingEgressId: null },
      data: { recordingEgressId: 'egress-1' },
    })
  })

  it('preserves recording.startedAt when patching the huddle timeline message status', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    vi.mocked(prisma.attachment.create).mockResolvedValue(RECORDING_ATTACHMENT as never)
    mockRecordingMessage({
      id: 'message-1',
      metadata: {
        huddleId: 'huddle-1',
        recording: {
          meetingId: 'meeting-1',
          startedAt: '2026-06-15T12:00:00.000Z',
          status: 'PROCESSING_LIVE',
        },
      },
    })
    vi.mocked(prisma.message.update).mockResolvedValue({} as never)

    await finalizeRecording(completeEgress() as never)

    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          metadata: expect.objectContaining({
            recording: {
              meetingId: 'meeting-1',
              startedAt: '2026-06-15T12:00:00.000Z',
              status: 'READY',
            },
          }),
          updatedSeq: 1n,
        },
      }),
    )
  })

  it('skips finalization side effects when a concurrent run already claimed the egress', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    vi.mocked(prisma.huddle.updateMany).mockResolvedValueOnce({ count: 0 } as never)

    await finalizeRecording(completeEgress() as never)

    expect(prisma.meeting.updateMany).not.toHaveBeenCalled()
    expect(prisma.attachment.create).not.toHaveBeenCalled()
    expect(enqueueAttachmentExtraction).not.toHaveBeenCalled()
  })
})
