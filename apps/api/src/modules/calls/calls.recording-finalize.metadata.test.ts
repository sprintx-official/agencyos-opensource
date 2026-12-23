import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getConversationTeamMemberIds } from '../../shared/socket/conversation-broadcast'
import { dispatch } from '../notifications/notification-dispatcher'
import { enqueueAttachmentExtraction } from '../file-intelligence/worker'
import { ensureHuddleStartedMessage } from './calls.huddle-state'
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

describe('calls recording finalize — metadata and notifications', () => {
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

  it('bubbles finalization failures so LiveKit webhook delivery can retry', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({ recordingStorageKey: null } as never)
    vi.mocked(prisma.meeting.updateMany).mockRejectedValue(new Error('database unavailable'))

    await expect(finalizeRecording(completeEgress() as never)).rejects.toThrow(
      'database unavailable',
    )
  })

  it('refreshes huddle meeting attendees from all sessions when recording finalizes', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    vi.mocked(prisma.huddleSession.findMany).mockResolvedValue([
      { userId: 'user-1' },
      { userId: 'late-joiner' },
    ] as never)
    mockFinalizeReadyDeps()

    await finalizeRecording(completeEgress() as never)

    expect(prisma.meetingAttendee.deleteMany).toHaveBeenCalledWith({
      where: { meetingId: 'meeting-1', userId: { in: ['user-1', 'late-joiner'] } },
    })
    expect(prisma.meetingAttendee.createMany).toHaveBeenCalledWith({
      data: [
        { meetingId: 'meeting-1', userId: 'user-1', attended: true },
        { meetingId: 'meeting-1', userId: 'late-joiner', attended: true },
      ],
    })
  })

  it('creates the huddle timeline message with ready recording metadata when finalization runs before the card exists', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(
      finalizeHuddle({ conversationId: 'conversation-1', startedAt }) as never,
    )
    mockFinalizeReadyDeps()

    await finalizeRecording(completeEgress() as never)

    expect(ensureHuddleStartedMessage).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      platform: 'DIRECT',
      projectId: 'project-1',
      accountId: null,
      sentAt: startedAt,
      metadata: {
        recording: { meetingId: 'meeting-1', status: 'READY' },
        meetingCard: { meetingId: 'meeting-1', durationSeconds: 1 },
        durationSeconds: 1,
      },
    })
    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', recordingEgressId: 'egress-1' },
      data: { recordingEgressId: null },
    })
  })

  it('sanitizes invalid recording file metadata before storing meeting artifacts', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(
      finalizeHuddle({ conversationId: 'conversation-1', startedAt: new Date() }) as never,
    )
    mockFinalizeReadyDeps()

    await finalizeRecording(
      completeEgress({
        fileResults: [{ filename: 'meeting-1.mp4', size: 10n, duration: -5_000_000_000n }],
      }) as never,
    )

    expect(prisma.attachment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ fileSize: 10 }),
      select: { id: true, storageKey: true, mimeType: true, fileName: true, fileSize: true },
    })
    expect(enqueueAttachmentExtraction).toHaveBeenCalledWith({
      attachmentId: 'attachment-1',
      storageKey: 'recordings/meeting-1.mp4',
      mimeType: 'video/mp4',
      fileName: 'meeting-1.mp4',
      fileSize: 10,
    })
    expect(ensureHuddleStartedMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({
          meetingCard: { meetingId: 'meeting-1', durationSeconds: 0 },
          durationSeconds: 0,
        }),
      }),
    )
  })

  it('reuses an existing recording attachment when a finalization webhook is retried', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    vi.mocked(prisma.attachment.findFirst).mockResolvedValue(RECORDING_ATTACHMENT as never)
    vi.mocked(prisma.attachment.create).mockResolvedValue({
      ...RECORDING_ATTACHMENT,
      id: 'duplicate-attachment',
    } as never)
    vi.mocked(prisma.huddle.update).mockResolvedValue({} as never)
    vi.mocked(prisma.message.findFirst).mockResolvedValue(null as never)

    await finalizeRecording(completeEgress() as never)

    expect(prisma.attachment.findFirst).toHaveBeenCalledWith({
      where: { storageKey: 'recordings/meeting-1.mp4', deletedAt: null },
      select: { id: true, storageKey: true, mimeType: true, fileName: true, fileSize: true },
    })
    expect(prisma.attachment.create).not.toHaveBeenCalled()
    expect(enqueueAttachmentExtraction).toHaveBeenCalledWith({
      attachmentId: 'attachment-1',
      storageKey: 'recordings/meeting-1.mp4',
      mimeType: 'video/mp4',
      fileName: 'meeting-1.mp4',
      fileSize: 10,
    })
  })

  it('continues retry side effects without rewriting meeting metadata when the recording key already exists', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    mockFinalizeReadyDeps()
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      recordingStorageKey: 'recordings/meeting-1.mp4',
    } as never)

    await finalizeRecording(completeEgress() as never)

    expect(prisma.meeting.updateMany).not.toHaveBeenCalled()
    expect(enqueueAttachmentExtraction).toHaveBeenCalledWith({
      attachmentId: 'attachment-1',
      storageKey: 'recordings/meeting-1.mp4',
      mimeType: 'video/mp4',
      fileName: 'meeting-1.mp4',
      fileSize: 10,
    })
    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', recordingEgressId: 'egress-1' },
      data: { recordingEgressId: null },
    })
  })

  it('notifies only eligible team members when a huddle recording is ready', async () => {
    vi.mocked(getConversationTeamMemberIds).mockResolvedValue(['team-1', 'team-2'] as never)
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(
      finalizeHuddle({
        startedById: 'team-1',
        conversation: {
          id: 'conversation-1',
          projectId: 'project-1',
          accountId: 'account-1',
          deletedAt: null,
          type: 'PROJECT_CHAT',
          members: [{ userId: 'team-1' }, { userId: 'team-2' }, { userId: 'client-1' }],
          project: {
            members: [{ userId: 'team-1' }, { userId: 'team-2' }, { userId: 'client-1' }],
          },
        },
      }) as never,
    )
    mockFinalizeReadyDeps()

    await finalizeRecording(completeEgress() as never)

    expect(getConversationTeamMemberIds).toHaveBeenCalledWith({
      id: 'conversation-1',
      type: 'PROJECT_CHAT',
      projectId: 'project-1',
      accountId: 'account-1',
      deletedAt: null,
    })
    expect(dispatch).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        recipientIds: ['team-1', 'team-2'],
        dedup: { entityType: 'MEETING', entityId: 'meeting-1:recording-ready' },
        payload: expect.objectContaining({ tag: 'recording-ready:meeting-1' }),
      }),
    )
  })

  it('keeps the egress linked for retry when ready metadata update fails', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    vi.mocked(prisma.attachment.findFirst).mockResolvedValue(RECORDING_ATTACHMENT as never)
    mockRecordingMessage({
      id: 'message-1',
      metadata: {
        huddleId: 'huddle-1',
        recording: { meetingId: 'meeting-1', status: 'PROCESSING' },
      },
    })
    vi.mocked(prisma.message.update).mockRejectedValue(new Error('message update failed'))
    vi.mocked(prisma.huddle.update).mockResolvedValue({} as never)

    await expect(finalizeRecording(completeEgress() as never)).rejects.toThrow(
      'message update failed',
    )

    expect(prisma.huddle.update).not.toHaveBeenCalled()
    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', recordingEgressId: null },
      data: { recordingEgressId: 'egress-1' },
    })
  })
})
