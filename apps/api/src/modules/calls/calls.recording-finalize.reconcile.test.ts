import { EgressStatus } from '@livekit/protocol'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { enqueueMeetingTranscription } from '../meetings/transcript.worker'
import { getEgressInfo } from './calls.livekit-client'
import { finalizeRecording, reconcileRecordingEgresses } from './calls.recording-finalize.service'
import {
  applyRecordingMockDefaults,
  completeEgress,
  finalizeHuddle,
  mockFinalizeReadyDeps,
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

describe('calls recording finalize — reconcile and transcription', () => {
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

  it('finalizes terminal recording egresses when the LiveKit webhook was missed', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      { id: 'huddle-1', recordingEgressId: 'egress-complete' },
      { id: 'huddle-2', recordingEgressId: 'pending:claim-1' },
      { id: 'huddle-3', recordingEgressId: 'egress-active' },
    ] as never)
    vi.mocked(getEgressInfo)
      .mockResolvedValueOnce(
        completeEgress({ egressId: 'egress-complete' }) as unknown as Awaited<
          ReturnType<typeof getEgressInfo>
        >,
      )
      .mockResolvedValueOnce({
        egressId: 'egress-active',
        status: EgressStatus.EGRESS_ACTIVE,
        fileResults: [],
      } as unknown as Awaited<ReturnType<typeof getEgressInfo>>)
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    mockFinalizeReadyDeps()

    const result = await reconcileRecordingEgresses()

    expect(result).toEqual({ checked: 2, finalized: 1 })
    expect(prisma.huddle.findMany).toHaveBeenCalledWith({
      where: { recordingEgressId: { not: null } },
      take: 25,
      select: {
        id: true,
        meetingId: true,
        recordingEgressId: true,
        status: true,
        endedAt: true,
        meeting: { select: { scheduleId: true } },
      },
    })
    expect(getEgressInfo).toHaveBeenCalledWith('egress-complete')
    expect(getEgressInfo).toHaveBeenCalledWith('egress-active')
    expect(prisma.meeting.updateMany).toHaveBeenCalledWith({
      where: { id: 'meeting-1', recordingStorageKey: null },
      data: {
        recordingStorageKey: 'recordings/meeting-1.mp4',
        recordingMimeType: 'video/mp4',
        transcript: null,
        keyOutcomes: null,
        transcriptStatus: 'NONE',
        transcriptError: null,
        endTime: expect.any(Date),
      },
    })
  })

  it('stops a recording egress that is still running long after its huddle ended', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      {
        id: 'huddle-1',
        meetingId: 'meeting-1',
        recordingEgressId: 'egress-active',
        status: 'ENDED',
        endedAt: new Date(Date.now() - 10 * 60 * 1000),
      },
    ] as never)
    vi.mocked(getEgressInfo).mockResolvedValue({
      egressId: 'egress-active',
      status: EgressStatus.EGRESS_ACTIVE,
      fileResults: [],
    } as unknown as Awaited<ReturnType<typeof getEgressInfo>>)

    const result = await reconcileRecordingEgresses()

    expect(result).toEqual({ checked: 1, finalized: 0 })
    expect(mocks.stopEgress).toHaveBeenCalledWith('egress-active')
    expect(prisma.huddle.findFirst).not.toHaveBeenCalled()
  })

  it('does not stop a recording egress that is still finalizing its upload', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      {
        id: 'huddle-1',
        meetingId: 'meeting-1',
        recordingEgressId: 'egress-ending',
        status: 'ENDED',
        endedAt: new Date(Date.now() - 10 * 60 * 1000),
      },
    ] as never)
    vi.mocked(getEgressInfo).mockResolvedValue({
      egressId: 'egress-ending',
      status: EgressStatus.EGRESS_ENDING,
      fileResults: [],
    } as unknown as Awaited<ReturnType<typeof getEgressInfo>>)

    const result = await reconcileRecordingEgresses()

    expect(result).toEqual({ checked: 1, finalized: 0 })
    expect(mocks.stopEgress).not.toHaveBeenCalled()
    expect(prisma.huddle.findFirst).not.toHaveBeenCalled()
  })

  it('leaves a recording egress alone while its huddle has only just ended', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      {
        id: 'huddle-1',
        meetingId: 'meeting-1',
        recordingEgressId: 'egress-active',
        status: 'ENDED',
        endedAt: new Date(),
      },
    ] as never)
    vi.mocked(getEgressInfo).mockResolvedValue({
      egressId: 'egress-active',
      status: EgressStatus.EGRESS_ACTIVE,
      fileResults: [],
    } as unknown as Awaited<ReturnType<typeof getEgressInfo>>)

    const result = await reconcileRecordingEgresses()

    expect(result).toEqual({ checked: 1, finalized: 0 })
    expect(mocks.stopEgress).not.toHaveBeenCalled()
  })

  it('clears the huddle egress claim and writes meeting recording metadata in one transaction', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(
      finalizeHuddle({ meeting: { scheduleId: 'schedule-1' } }) as never,
    )
    mockFinalizeReadyDeps()

    await finalizeRecording(completeEgress() as never)

    expect(prisma.$transaction).toHaveBeenCalled()
    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', recordingEgressId: 'egress-1' },
      data: { recordingEgressId: null },
    })
    expect(prisma.meeting.updateMany).toHaveBeenCalledWith({
      where: { id: 'meeting-1', recordingStorageKey: null },
      data: expect.objectContaining({ recordingStorageKey: 'recordings/meeting-1.mp4' }),
    })
  })

  it('does not extend a scheduled meeting timer interval when recording finalization finishes later', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(
      finalizeHuddle({ meeting: { scheduleId: 'schedule-1' } }) as never,
    )
    mockFinalizeReadyDeps()

    await finalizeRecording(completeEgress() as never)

    expect(prisma.meeting.updateMany).toHaveBeenCalledWith({
      where: { id: 'meeting-1', recordingStorageKey: null },
      data: {
        recordingStorageKey: 'recordings/meeting-1.mp4',
        recordingMimeType: 'video/mp4',
        transcript: null,
        keyOutcomes: null,
        transcriptStatus: 'NONE',
        transcriptError: null,
      },
    })
  })

  it('auto-transcribes a scheduled recording when it finalizes', async () => {
    process.env.EXTRACTOR_URL = 'http://extractor.test'
    process.env.EXTRACTOR_SHARED_SECRET = 'secret'
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(
      finalizeHuddle({ meeting: { scheduleId: 'schedule-1' } }) as never,
    )
    mockFinalizeReadyDeps()

    await finalizeRecording(completeEgress() as never)

    expect(prisma.meeting.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'meeting-1',
        recordingStorageKey: 'recordings/meeting-1.mp4',
        transcriptStatus: 'NONE',
      },
      data: { transcriptStatus: 'PROCESSING', transcriptError: null },
    })
    expect(enqueueMeetingTranscription).toHaveBeenCalledWith({
      meetingId: 'meeting-1',
      storageKey: 'recordings/meeting-1.mp4',
      mimeType: 'video/mp4',
    })
  })

  it('auto-transcribes an ad-hoc recording when it finalizes', async () => {
    process.env.EXTRACTOR_URL = 'http://extractor.test'
    process.env.EXTRACTOR_SHARED_SECRET = 'secret'
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    mockFinalizeReadyDeps()

    await finalizeRecording(completeEgress() as never)

    expect(prisma.meeting.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'meeting-1',
        recordingStorageKey: 'recordings/meeting-1.mp4',
        transcriptStatus: 'NONE',
      },
      data: { transcriptStatus: 'PROCESSING', transcriptError: null },
    })
    expect(enqueueMeetingTranscription).toHaveBeenCalledWith({
      meetingId: 'meeting-1',
      storageKey: 'recordings/meeting-1.mp4',
      mimeType: 'video/mp4',
    })
  })

  it('does not enqueue transcription when the extractor is not configured', async () => {
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(finalizeHuddle() as never)
    mockFinalizeReadyDeps()

    await finalizeRecording(completeEgress() as never)

    expect(enqueueMeetingTranscription).not.toHaveBeenCalled()
  })

  it('clears stale pending recording claims and leaves fresh claims pending', async () => {
    const now = Date.now()
    const oldClaim = `pending:${now - 10 * 60 * 1000}:old-claim`
    const freshClaim = `pending:${now}:fresh-claim`
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      { id: 'old-huddle', meetingId: 'meeting-old', recordingEgressId: oldClaim },
      { id: 'fresh-huddle', meetingId: null, recordingEgressId: freshClaim },
    ] as never)

    const result = await reconcileRecordingEgresses()

    expect(result).toEqual({ checked: 0, finalized: 0 })
    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'old-huddle', recordingEgressId: oldClaim },
      data: { meetingId: null, recordingEgressId: null },
    })
    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-old' },
      data: { deletedAt: expect.any(Date) },
    })
    expect(getEgressInfo).not.toHaveBeenCalled()
    expect(prisma.huddle.updateMany).not.toHaveBeenCalledWith({
      where: { id: 'fresh-huddle', recordingEgressId: freshClaim },
      data: expect.any(Object),
    })
  })

  it('does not delete generated scheduled meetings when clearing stale pending claims', async () => {
    const oldClaim = `pending:${Date.now() - 10 * 60 * 1000}:old-claim`
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      {
        id: 'scheduled-huddle',
        meetingId: 'meeting-scheduled',
        recordingEgressId: oldClaim,
        meeting: { scheduleId: 'schedule-1' },
      },
    ] as never)

    const result = await reconcileRecordingEgresses()

    expect(result).toEqual({ checked: 0, finalized: 0 })
    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'scheduled-huddle', recordingEgressId: oldClaim },
      data: { recordingEgressId: null },
    })
    expect(prisma.meeting.update).not.toHaveBeenCalled()
  })
})
