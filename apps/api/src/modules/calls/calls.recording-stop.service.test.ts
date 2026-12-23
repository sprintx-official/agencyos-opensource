import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { ensureHuddleStartedMessage } from './calls.huddle-state'
import { stopRecording } from './calls.recording.service'
import {
  applyRecordingMockDefaults,
  mockRecordingMessage,
  stopHuddle,
} from './calls.recording.test-support'

const mocks = vi.hoisted(() => ({
  stopEgress: vi.fn(),
  isParticipantInRoom: vi.fn(),
  openHuddleSession: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => {
  const prismaMock = {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(async (callback: (tx: unknown) => unknown) => callback(prismaMock)),
    huddle: {
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    huddleSession: { findFirst: vi.fn(), findMany: vi.fn() },
    meetingAttendee: { deleteMany: vi.fn(), createMany: vi.fn() },
    meeting: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    message: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    attachment: { findFirst: vi.fn() },
  }
  return { prisma: prismaMock }
})

vi.mock('../../shared/lib/conversation-access', () => ({ checkConversationAccess: vi.fn() }))
vi.mock('../meetings/meetings.service', () => ({ createMeeting: vi.fn(), updateMeeting: vi.fn() }))
vi.mock('./calls.livekit-client', () => ({
  startRoomComposite: vi.fn(),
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
  signMessageWithSeq: vi.fn(async (message: unknown) => message),
}))
vi.mock('../chat-sync/seq', () => ({
  nextSeq: vi.fn(async () => 1n),
  bumpUpdatedSeq: vi.fn(async () => 1n),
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

describe('calls recording stop', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyRecordingMockDefaults()
  })

  it('blocks a participant who is not HR or the meeting owner', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(stopHuddle() as never)

    await expect(
      stopRecording({ huddleId: 'huddle-1', userId: 'user-2', role: 'BUILDER' }),
    ).rejects.toThrow('Only HR or the meeting owner can stop recording')

    expect(mocks.stopEgress).not.toHaveBeenCalled()
  })

  it('allows HR to stop recording', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(stopHuddle() as never)
    mocks.stopEgress.mockResolvedValue(undefined)

    await stopRecording({ huddleId: 'huddle-1', userId: 'hr-1', role: 'HR' })

    expect(mocks.stopEgress).toHaveBeenCalledWith('egress-1')
  })

  it('allows an admin (OWNER) to stop recording', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      stopHuddle({ meetingId: 'meeting-1' }) as never,
    )
    mocks.stopEgress.mockResolvedValue(undefined)

    await stopRecording({ huddleId: 'huddle-1', userId: 'admin-1', role: 'OWNER' })

    expect(mocks.stopEgress).toHaveBeenCalledWith('egress-1')
  })

  it('blocks recording stop when the caller no longer has conversation access', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      stopHuddle({ meetingId: 'meeting-1' }) as never,
    )
    vi.mocked(checkConversationAccess).mockResolvedValue({ ok: false } as never)

    await expect(
      stopRecording({ huddleId: 'huddle-1', userId: 'starter-1', role: 'OWNER' }),
    ).rejects.toThrow('Not authorised for this conversation')

    expect(mocks.stopEgress).not.toHaveBeenCalled()
    expect(prisma.message.update).not.toHaveBeenCalled()
  })

  it('does not call LiveKit stop when recording is still starting', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      stopHuddle({ recordingEgressId: 'pending:claim-1' }) as never,
    )

    await expect(
      stopRecording({ huddleId: 'huddle-1', userId: 'starter-1', role: 'OWNER' }),
    ).rejects.toThrow('Recording is still starting')

    expect(mocks.stopEgress).not.toHaveBeenCalled()
  })

  it('allows the meeting owner to stop recording', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      stopHuddle({ meetingId: 'meeting-1', meeting: { createdById: 'owner-1' } }) as never,
    )
    mocks.stopEgress.mockResolvedValue(undefined)

    await stopRecording({ huddleId: 'huddle-1', userId: 'owner-1', role: 'BUILDER' })

    expect(mocks.stopEgress).toHaveBeenCalledWith('egress-1')
  })

  it('persists huddle recording as processing after stop succeeds', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      stopHuddle({
        startedAt,
        meetingId: 'meeting-1',
        conversation: { type: 'DIRECT', projectId: 'project-1', accountId: null },
      }) as never,
    )
    mockRecordingMessage({
      id: 'message-1',
      metadata: {
        huddleId: 'huddle-1',
        recording: { meetingId: 'meeting-1', status: 'PROCESSING_LIVE' },
      },
    })
    vi.mocked(prisma.message.update).mockResolvedValue({} as never)
    mocks.stopEgress.mockResolvedValue(undefined)

    await stopRecording({ huddleId: 'huddle-1', userId: 'starter-1', role: 'OWNER' })

    expect(prisma.message.update).toHaveBeenCalledWith({
      where: { id: 'message-1' },
      data: {
        metadata: {
          huddleId: 'huddle-1',
          recording: { meetingId: 'meeting-1', status: 'PROCESSING' },
        },
        updatedSeq: 1n,
      },
      include: {},
    })
  })

  it('creates the huddle timeline message with processing metadata when recording stops before the card exists', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      stopHuddle({
        startedAt,
        meetingId: 'meeting-1',
        conversation: { type: 'DIRECT', projectId: 'project-1', accountId: null },
      }) as never,
    )
    vi.mocked(prisma.message.findFirst).mockResolvedValue(null as never)
    mocks.stopEgress.mockResolvedValue(undefined)

    await stopRecording({ huddleId: 'huddle-1', userId: 'starter-1', role: 'OWNER' })

    expect(ensureHuddleStartedMessage).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'starter-1',
      platform: 'DIRECT',
      projectId: 'project-1',
      accountId: null,
      sentAt: startedAt,
      metadata: { recording: { meetingId: 'meeting-1', status: 'PROCESSING' } },
    })
  })

  it('blocks the huddle starter from stopping unless they own the meeting or are HR', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      stopHuddle({ startedById: 'starter-1', meeting: { createdById: 'owner-1' } }) as never,
    )

    await expect(
      stopRecording({ huddleId: 'huddle-1', userId: 'starter-1', role: 'BUILDER' }),
    ).rejects.toThrow('Only HR or the meeting owner can stop recording')

    expect(mocks.stopEgress).not.toHaveBeenCalled()
  })

  it('allows HR, an owner, and the meeting owner to stop a scheduled meeting recording', async () => {
    mocks.stopEgress.mockResolvedValue(undefined)
    const scheduled = {
      meetingId: 'meeting-1',
      meeting: { createdById: 'owner-1', scheduleId: 'schedule-1' },
    }

    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(stopHuddle(scheduled) as never)
    await stopRecording({ huddleId: 'huddle-1', userId: 'admin-1', role: 'OWNER' })
    expect(mocks.stopEgress).toHaveBeenCalledWith('egress-1')

    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(stopHuddle(scheduled) as never)
    await stopRecording({ huddleId: 'huddle-1', userId: 'hr-1', role: 'HR' })
    expect(mocks.stopEgress).toHaveBeenCalledTimes(2)

    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(stopHuddle(scheduled) as never)
    await stopRecording({ huddleId: 'huddle-1', userId: 'owner-1', role: 'BUILDER' })
    expect(mocks.stopEgress).toHaveBeenCalledTimes(3)
  })

  it('still blocks a non-owner participant from stopping a scheduled meeting recording', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(
      stopHuddle({
        meetingId: 'meeting-1',
        meeting: { createdById: 'owner-1', scheduleId: 'schedule-1' },
      }) as never,
    )

    await expect(
      stopRecording({ huddleId: 'huddle-1', userId: 'user-2', role: 'BUILDER' }),
    ).rejects.toThrow('Only HR or the meeting owner can stop recording')

    expect(mocks.stopEgress).not.toHaveBeenCalled()
    expect(prisma.message.update).not.toHaveBeenCalled()
  })
})
