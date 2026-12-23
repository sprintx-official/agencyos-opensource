import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { createMeeting } from '../meetings/meetings.service'
import { isParticipantInRoom, startRoomComposite } from './calls.livekit-client'
import { ensureHuddleStartedMessage } from './calls.huddle-state'
import { openHuddleSession } from './calls.service'
import { startRecording } from './calls.recording.service'
import { signMessageWithSeq } from '../../shared/socket/conversation-message-create'
import { applyRecordingMockDefaults, startHuddle } from './calls.recording.test-support'

const mocks = vi.hoisted(() => ({
  createMeeting: vi.fn(),
  startRoomComposite: vi.fn(),
  stopEgress: vi.fn(),
  isParticipantInRoom: vi.fn(),
  openHuddleSession: vi.fn(),
  bumpUpdatedSeq: vi.fn(),
}))

vi.mock('../chat-sync/seq', () => ({ bumpUpdatedSeq: mocks.bumpUpdatedSeq }))

vi.mock('../../shared/lib/prisma', () => {
  const prismaMock = {
    $transaction: vi.fn(async (callback: (tx: unknown) => unknown) => callback(prismaMock)),
    huddle: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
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

vi.mock('../../shared/lib/conversation-access', () => ({ checkConversationAccess: vi.fn() }))
vi.mock('../meetings/meetings.service', () => ({
  createMeeting: mocks.createMeeting,
  updateMeeting: vi.fn(),
}))
vi.mock('./calls.livekit-client', () => ({
  startRoomComposite: mocks.startRoomComposite,
  stopEgress: mocks.stopEgress,
  isParticipantInRoom: mocks.isParticipantInRoom,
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
  toSeqNumber: (v: bigint) => Number(v),
  signMessageWithSeq: vi.fn(async (m: Record<string, unknown>) => m),
}))
vi.mock('../../shared/socket/conversation-broadcast', () => ({
  getConversationTeamMemberIds: vi.fn(),
}))
vi.mock('./calls.service', () => ({
  CallsAuthError: class CallsAuthError extends Error {},
  CallsNotFoundError: class CallsNotFoundError extends Error {},
  openHuddleSession: mocks.openHuddleSession,
}))
vi.mock('../../shared/lib/logger', () => ({
  logger: { debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}))

const owner = { huddleId: 'huddle-1', userId: 'user-1', role: 'OWNER' }

describe('calls recording start', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyRecordingMockDefaults()
    vi.mocked(prisma.huddleSession.findFirst).mockResolvedValue({ id: 'session-1' } as never)
    vi.mocked(createMeeting).mockResolvedValue({ id: 'meeting-1' } as never)
    vi.mocked(startRoomComposite).mockResolvedValue('egress-1')
    vi.mocked(prisma.huddle.update).mockResolvedValue({} as never)
    vi.mocked(prisma.message.findFirst).mockResolvedValue(null as never)
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ role: 'BUILDER' } as never)
  })

  it('creates timestamped pending recording claims before starting LiveKit egress', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(startHuddle() as never)

    await startRecording(owner)

    expect(prisma.huddle.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'huddle-1', status: 'ACTIVE', meetingId: null, recordingEgressId: null },
      data: { recordingEgressId: expect.stringMatching(/^pending:\d+:/) },
    })
  })

  it('blocks recording start when the caller no longer has conversation access', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(startHuddle() as never)
    vi.mocked(checkConversationAccess).mockResolvedValue({ ok: false } as never)

    await expect(startRecording(owner)).rejects.toThrow('Not authorised for this conversation')

    expect(prisma.huddle.updateMany).not.toHaveBeenCalled()
    expect(createMeeting).not.toHaveBeenCalled()
    expect(startRoomComposite).not.toHaveBeenCalled()
  })

  it('opens a missing huddle session from LiveKit presence when recording starts before the webhook arrives', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(startHuddle() as never)
    vi.mocked(prisma.huddleSession.findFirst).mockResolvedValue(null as never)
    vi.mocked(isParticipantInRoom).mockResolvedValue(true)

    await startRecording(owner)

    expect(isParticipantInRoom).toHaveBeenCalledWith('room-1', 'user-1')
    expect(openHuddleSession).toHaveBeenCalledWith({ huddleId: 'huddle-1', userId: 'user-1' })
    expect(createMeeting).toHaveBeenCalled()
    expect(startRoomComposite).toHaveBeenCalledWith('room-1', 'meeting-1')
  })

  it('records a scheduled huddle into the existing generated meeting', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      startHuddle({
        meetingId: 'meeting-1',
        meeting: { id: 'meeting-1', scheduleId: 'schedule-1', recordingStorageKey: null },
        autoRecord: true,
      }) as never,
    )
    vi.mocked(prisma.meeting.findUniqueOrThrow).mockResolvedValue({ id: 'meeting-1' } as never)

    await startRecording(owner)

    expect(createMeeting).not.toHaveBeenCalled()
    expect(startRoomComposite).toHaveBeenCalledWith('room-1', 'meeting-1')
    expect(prisma.huddle.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: 'huddle-1',
        status: 'ACTIVE',
        meetingId: 'meeting-1',
        recordingEgressId: null,
      },
      data: { recordingEgressId: expect.stringMatching(/^pending:\d+:/) },
    })
    expect(prisma.huddle.updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        id: 'huddle-1',
        status: 'ACTIVE',
        recordingEgressId: expect.stringMatching(/^pending:/),
      },
      data: { meetingId: 'meeting-1', recordingEgressId: 'egress-1' },
    })
  })

  it('does not start another recording for a finalized scheduled meeting', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      startHuddle({
        meetingId: 'meeting-1',
        meeting: {
          id: 'meeting-1',
          scheduleId: 'schedule-1',
          recordingStorageKey: 'recordings/meeting-1.mp4',
        },
        autoRecord: true,
      }) as never,
    )

    await expect(startRecording(owner)).rejects.toThrow(
      'Recording already in progress or completed',
    )

    expect(prisma.huddle.updateMany).not.toHaveBeenCalled()
    expect(startRoomComposite).not.toHaveBeenCalled()
  })

  it('keeps rejecting recording start when the caller is not present in DB or LiveKit', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(startHuddle() as never)
    vi.mocked(prisma.huddleSession.findFirst).mockResolvedValue(null as never)
    vi.mocked(isParticipantInRoom).mockResolvedValue(false)

    await expect(startRecording(owner)).rejects.toThrow(
      'You must be in the huddle to start recording',
    )

    expect(openHuddleSession).not.toHaveBeenCalled()
    expect(prisma.huddle.updateMany).not.toHaveBeenCalled()
    expect(createMeeting).not.toHaveBeenCalled()
    expect(startRoomComposite).not.toHaveBeenCalled()
  })

  it('recovers a stale pending claim when starting a new recording', async () => {
    const oldClaim = `pending:${Date.now() - 10 * 60 * 1000}:old-claim`
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      startHuddle({ meetingId: 'old-meeting', recordingEgressId: oldClaim }) as never,
    )
    vi.mocked(createMeeting).mockResolvedValue({ id: 'new-meeting' } as never)

    await startRecording(owner)

    expect(prisma.huddle.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'huddle-1', recordingEgressId: oldClaim },
      data: { meetingId: null, recordingEgressId: null },
    })
    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'old-meeting' },
      data: { deletedAt: expect.any(Date) },
    })
    expect(createMeeting).toHaveBeenCalled()
    expect(startRoomComposite).toHaveBeenCalledWith('room-1', 'new-meeting')
  })

  it('clears a stale pending claim without deleting a generated scheduled meeting', async () => {
    const oldClaim = `pending:${Date.now() - 10 * 60 * 1000}:old-claim`
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      startHuddle({
        meetingId: 'meeting-1',
        recordingEgressId: oldClaim,
        meeting: { id: 'meeting-1', scheduleId: 'schedule-1', recordingStorageKey: null },
      }) as never,
    )
    vi.mocked(prisma.meeting.findUniqueOrThrow).mockResolvedValue({ id: 'meeting-1' } as never)

    await startRecording(owner)

    expect(prisma.huddle.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'huddle-1', recordingEgressId: oldClaim },
      data: { recordingEgressId: null },
    })
    expect(prisma.meeting.update).not.toHaveBeenCalled()
    expect(createMeeting).not.toHaveBeenCalled()
    expect(startRoomComposite).toHaveBeenCalledWith('room-1', 'meeting-1')
  })

  it('does not treat an auto-record request as authorized on a non-scheduled huddle', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      startHuddle({ startedById: 'host-1', autoRecord: true, meeting: null }) as never,
    )

    await expect(
      startRecording({
        huddleId: 'huddle-1',
        userId: 'user-1',
        role: 'BUILDER',
        allowAutoRecord: true,
      }),
    ).rejects.toThrow('Only the huddle starter or an admin can start recording')

    expect(startRoomComposite).not.toHaveBeenCalled()
  })

  it('soft-deletes the created meeting and clears huddle recording fields when egress start fails', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(startHuddle() as never)
    vi.mocked(startRoomComposite).mockRejectedValue(new Error('egress unavailable'))

    await expect(startRecording(owner)).rejects.toThrow('egress unavailable')

    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-1' },
      data: { deletedAt: expect.any(Date) },
    })
    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', recordingEgressId: expect.stringMatching(/^pending:/) },
      data: { meetingId: null, recordingEgressId: null },
    })
  })

  it('keeps a generated scheduled meeting attached when egress start fails', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      startHuddle({
        meetingId: 'meeting-1',
        meeting: { id: 'meeting-1', scheduleId: 'schedule-1', recordingStorageKey: null },
        autoRecord: true,
      }) as never,
    )
    vi.mocked(prisma.meeting.findUniqueOrThrow).mockResolvedValue({ id: 'meeting-1' } as never)
    vi.mocked(startRoomComposite).mockRejectedValue(new Error('egress unavailable'))

    await expect(startRecording(owner)).rejects.toThrow('egress unavailable')

    expect(prisma.meeting.update).not.toHaveBeenCalled()
    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', recordingEgressId: expect.stringMatching(/^pending:/) },
      data: { recordingEgressId: null },
    })
  })

  it('syncs current huddle participants into the meeting when recording starts', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(startHuddle() as never)
    vi.mocked(prisma.huddleSession.findMany).mockResolvedValue([
      { userId: 'user-1' },
      { userId: 'user-2' },
      { userId: 'user-1' },
    ] as never)

    await startRecording(owner)

    expect(prisma.meetingAttendee.deleteMany).toHaveBeenCalledWith({
      where: { meetingId: 'meeting-1', userId: { in: ['user-1', 'user-2'] } },
    })
    expect(prisma.meetingAttendee.createMany).toHaveBeenCalledWith({
      data: [
        { meetingId: 'meeting-1', userId: 'user-1', attended: true },
        { meetingId: 'meeting-1', userId: 'user-2', attended: true },
      ],
    })
  })

  it('creates the huddle timeline message with live recording metadata when recording starts before the card exists', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      startHuddle({
        startedAt,
        conversation: {
          id: 'conversation-1',
          title: 'General',
          projectId: 'project-1',
          accountId: null,
          type: 'DIRECT',
        },
      }) as never,
    )

    await startRecording(owner)

    expect(ensureHuddleStartedMessage).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      platform: 'DIRECT',
      projectId: 'project-1',
      accountId: null,
      sentAt: startedAt,
      metadata: {
        recording: {
          meetingId: 'meeting-1',
          startedAt: expect.any(String),
          status: 'PROCESSING_LIVE',
        },
      },
    })
  })

  it('does not create a meeting or start egress if another recording request already claimed the huddle', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(startHuddle() as never)
    vi.mocked(prisma.huddle.updateMany).mockResolvedValue({ count: 0 } as never)

    await expect(startRecording(owner)).rejects.toThrow(
      'Recording already in progress or completed',
    )

    expect(prisma.huddle.updateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', status: 'ACTIVE', meetingId: null, recordingEgressId: null },
      data: { recordingEgressId: expect.stringMatching(/^pending:/) },
    })
    expect(createMeeting).not.toHaveBeenCalled()
    expect(startRoomComposite).not.toHaveBeenCalled()
  })

  it('stops egress and soft-deletes the meeting if the huddle ends before recording attach', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(startHuddle() as never)
    vi.mocked(prisma.huddle.updateMany)
      .mockResolvedValueOnce({ count: 1 } as never)
      .mockResolvedValueOnce({ count: 0 } as never)
      .mockResolvedValueOnce({ count: 1 } as never)
    mocks.stopEgress.mockResolvedValue(undefined)

    await expect(startRecording(owner)).rejects.toThrow(
      'Recording start was cancelled or superseded',
    )

    expect(prisma.huddle.updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        id: 'huddle-1',
        status: 'ACTIVE',
        recordingEgressId: expect.stringMatching(/^pending:/),
      },
      data: { meetingId: 'meeting-1', recordingEgressId: 'egress-1' },
    })
    expect(mocks.stopEgress).toHaveBeenCalledWith('egress-1')
    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-1' },
      data: { deletedAt: expect.any(Date) },
    })
  })

  it('stamps updatedSeq on the huddle card when recording starts', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(startHuddle() as never)
    vi.mocked(prisma.message.findFirst).mockResolvedValue({ id: 'card-1', metadata: {} } as never)
    vi.mocked(prisma.message.update).mockResolvedValue({ id: 'card-1', updatedSeq: 4n } as never)
    mocks.bumpUpdatedSeq.mockResolvedValue(7n)
    await startRecording(owner)
    expect(mocks.bumpUpdatedSeq).toHaveBeenCalledWith(prisma, 'conversation-1', 'card-1')
    expect(signMessageWithSeq).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'card-1', updatedSeq: 7n }),
    )
  })
})
