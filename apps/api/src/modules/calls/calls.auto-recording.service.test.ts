import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { createMeeting } from '../meetings/meetings.service'
import { startRoomComposite } from './calls.livekit-client'
import { startAutoRecordingForHuddle } from './calls.recording.service'
import { applyRecordingMockDefaults, startHuddle } from './calls.recording.test-support'

const mocks = vi.hoisted(() => ({
  createMeeting: vi.fn(),
  startRoomComposite: vi.fn(),
  stopEgress: vi.fn(),
  isParticipantInRoom: vi.fn(),
  openHuddleSession: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => {
  const prismaMock = {
    $transaction: vi.fn(async (callback: (tx: unknown) => unknown) => callback(prismaMock)),
    huddle: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    user: { findUnique: vi.fn() },
    huddleSession: { findFirst: vi.fn(), findMany: vi.fn() },
    meetingAttendee: { deleteMany: vi.fn(), createMany: vi.fn() },
    meeting: {
      findUniqueOrThrow: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    message: { findFirst: vi.fn(), update: vi.fn() },
    attachment: { findFirst: vi.fn() },
  }
  return { prisma: prismaMock }
})
vi.mock('../../shared/lib/conversation-access', () => ({
  checkConversationAccess: vi.fn(async () => ({ ok: true })),
}))
vi.mock('../meetings/meetings.service', () => ({
  createMeeting: mocks.createMeeting,
  updateMeeting: vi.fn(),
}))
vi.mock('./calls.livekit-client', () => ({
  startRoomComposite: mocks.startRoomComposite,
  stopEgress: mocks.stopEgress,
  isParticipantInRoom: mocks.isParticipantInRoom,
}))
vi.mock('./calls.service', () => ({
  CallsAuthError: class CallsAuthError extends Error {},
  CallsNotFoundError: class CallsNotFoundError extends Error {},
  openHuddleSession: mocks.openHuddleSession,
}))
vi.mock('./calls.huddle-state', () => ({
  ensureHuddleStartedMessage: vi.fn(async () => ({
    created: true,
    message: { id: 'message-1', serverSeq: 10n, updatedSeq: 10n, metadata: {} },
  })),
}))
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: vi.fn(async (value) => value) }))
vi.mock('../../shared/socket/index', () => ({ getIO: () => ({ to: () => ({ emit: vi.fn() }) }) }))
vi.mock('../../shared/socket/conversation-message-shared', () => ({ MESSAGE_INCLUDE: {} }))
vi.mock('../../shared/socket/conversation-message-create', () => ({
  toSeqNumber: (value: bigint) => Number(value),
}))
vi.mock('../../shared/socket/conversation-broadcast', () => ({
  getConversationTeamMemberIds: vi.fn(async () => []),
}))
vi.mock('../../shared/lib/logger', () => ({
  logger: { debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}))

describe('huddle auto recording', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyRecordingMockDefaults()
    vi.mocked(prisma.huddleSession.findFirst).mockResolvedValue({ id: 'session-1' } as never)
    vi.mocked(startRoomComposite).mockResolvedValue('egress-1')
    vi.mocked(prisma.message.findFirst).mockResolvedValue(null as never)
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ role: 'BUILDER' } as never)
  })

  it('starts recording for auto-record scheduled huddles', async () => {
    vi.mocked(prisma.huddle.findUnique)
      .mockResolvedValueOnce({
        autoRecord: true,
        status: 'ACTIVE',
        recordingEgressId: null,
        meeting: { scheduleId: 'schedule-1', recordingStorageKey: null },
      } as never)
      .mockResolvedValueOnce(
        startHuddle({
          meetingId: 'meeting-1',
          meeting: { id: 'meeting-1', scheduleId: 'schedule-1', recordingStorageKey: null },
          autoRecord: true,
        }) as never,
      )
    vi.mocked(prisma.meeting.findUniqueOrThrow).mockResolvedValue({ id: 'meeting-1' } as never)

    await startAutoRecordingForHuddle({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(startRoomComposite).toHaveBeenCalledWith('room-1', 'meeting-1')
  })

  it('auto-records a scheduled huddle even when the auto-record flag is off', async () => {
    vi.mocked(prisma.huddle.findUnique)
      .mockResolvedValueOnce({
        autoRecord: false,
        status: 'ACTIVE',
        recordingEgressId: null,
        meeting: { scheduleId: 'schedule-1', recordingStorageKey: null },
      } as never)
      .mockResolvedValueOnce(
        startHuddle({
          meetingId: 'meeting-1',
          meeting: { id: 'meeting-1', scheduleId: 'schedule-1', recordingStorageKey: null },
          autoRecord: false,
        }) as never,
      )
    vi.mocked(prisma.meeting.findUniqueOrThrow).mockResolvedValue({ id: 'meeting-1' } as never)

    await startAutoRecordingForHuddle({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(startRoomComposite).toHaveBeenCalledWith('room-1', 'meeting-1')
  })

  it('recovers a stale pending recording claim', async () => {
    const oldClaim = `pending:${Date.now() - 10 * 60 * 1000}:old-claim`
    vi.mocked(prisma.huddle.findUnique)
      .mockResolvedValueOnce({
        autoRecord: true,
        status: 'ACTIVE',
        recordingEgressId: oldClaim,
        meeting: { scheduleId: 'schedule-1', recordingStorageKey: null },
      } as never)
      .mockResolvedValueOnce(
        startHuddle({
          meetingId: 'meeting-1',
          recordingEgressId: oldClaim,
          meeting: { id: 'meeting-1', scheduleId: 'schedule-1', recordingStorageKey: null },
          autoRecord: true,
        }) as never,
      )
    vi.mocked(prisma.meeting.findUniqueOrThrow).mockResolvedValue({ id: 'meeting-1' } as never)

    await startAutoRecordingForHuddle({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(prisma.huddle.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'huddle-1', recordingEgressId: oldClaim },
      data: { recordingEgressId: null },
    })
  })

  it('does not auto-record a scheduled huddle with a completed recording', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      autoRecord: true,
      status: 'ACTIVE',
      recordingEgressId: null,
      meeting: { scheduleId: 'schedule-1', recordingStorageKey: 'recordings/meeting-1.mp4' },
    } as never)

    await startAutoRecordingForHuddle({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(prisma.user.findUnique).not.toHaveBeenCalled()
    expect(startRoomComposite).not.toHaveBeenCalled()
  })

  it('does not auto-record a huddle that is not part of a scheduled meeting', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      autoRecord: true,
      status: 'ACTIVE',
      recordingEgressId: null,
      meeting: null,
    } as never)

    await startAutoRecordingForHuddle({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(prisma.user.findUnique).not.toHaveBeenCalled()
    expect(createMeeting).not.toHaveBeenCalled()
    expect(startRoomComposite).not.toHaveBeenCalled()
  })
})
