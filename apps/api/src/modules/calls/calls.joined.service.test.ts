import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { confirmHuddleJoined } from './calls.joined.service'

const callsServiceMocks = vi.hoisted(() => ({
  openHuddleSession: vi.fn(),
}))

const recordingMocks = vi.hoisted(() => ({
  startAutoRecordingForHuddle: vi.fn(),
}))

const socketMocks = vi.hoisted(() => ({
  to: vi.fn(),
  emit: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    huddle: {
      findUnique: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/conversation-access', () => ({
  checkConversationAccess: vi.fn(),
}))

vi.mock('./calls.service', () => ({
  CallsAuthError: class CallsAuthError extends Error {},
  CallsNotFoundError: class CallsNotFoundError extends Error {},
  openHuddleSession: callsServiceMocks.openHuddleSession,
}))

vi.mock('./calls.recording.service', () => ({
  startAutoRecordingForHuddle: recordingMocks.startAutoRecordingForHuddle,
}))

vi.mock('../../shared/socket/index', () => ({
  getIO: () => ({ to: socketMocks.to }),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: { warn: vi.fn() },
}))

describe('confirmHuddleJoined', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    socketMocks.to.mockReturnValue({ emit: socketMocks.emit })
    vi.mocked(checkConversationAccess).mockResolvedValue({ ok: true } as never)
    callsServiceMocks.openHuddleSession.mockResolvedValue(true)
    recordingMocks.startAutoRecordingForHuddle.mockResolvedValue(undefined)
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ACTIVE',
      autoRecord: true,
      meeting: { scheduleId: 'schedule-1' },
    } as never)
  })

  it('opens the participant session and starts auto-recording after LiveKit connects', async () => {
    const result = await confirmHuddleJoined({
      huddleId: 'huddle-1',
      userId: 'user-1',
      role: 'BUILDER',
    })

    expect(result).toEqual({ opened: true })
    expect(callsServiceMocks.openHuddleSession).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
    expect(recordingMocks.startAutoRecordingForHuddle).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
    expect(socketMocks.to).toHaveBeenCalledWith('conversation:conversation-1')
    expect(socketMocks.emit).toHaveBeenCalledWith('call:participant_joined', {
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
  })

  it('does not auto-record regular huddles', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ACTIVE',
      autoRecord: false,
      meeting: null,
    } as never)

    await confirmHuddleJoined({
      huddleId: 'huddle-1',
      userId: 'user-1',
      role: 'BUILDER',
    })

    expect(callsServiceMocks.openHuddleSession).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
    expect(recordingMocks.startAutoRecordingForHuddle).not.toHaveBeenCalled()
  })

  it('does not auto-record a channel huddle without a scheduled meeting', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ACTIVE',
      autoRecord: true,
      meeting: null,
    } as never)

    await confirmHuddleJoined({
      huddleId: 'huddle-1',
      userId: 'user-1',
      role: 'BUILDER',
    })

    expect(recordingMocks.startAutoRecordingForHuddle).not.toHaveBeenCalled()
  })

  it('keeps the connected participant in the huddle if auto-recording fails', async () => {
    recordingMocks.startAutoRecordingForHuddle.mockRejectedValue(new Error('egress failed'))

    const result = await confirmHuddleJoined({
      huddleId: 'huddle-1',
      userId: 'user-1',
      role: 'BUILDER',
    })

    expect(result).toEqual({ opened: true })
    expect(socketMocks.emit).toHaveBeenCalledWith('call:participant_joined', {
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
  })

  it('auto-records a scheduled meeting huddle even when the auto-record flag is off', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ACTIVE',
      autoRecord: false,
      meeting: { scheduleId: 'schedule-1' },
    } as never)

    await confirmHuddleJoined({
      huddleId: 'huddle-1',
      userId: 'user-1',
      role: 'BUILDER',
    })

    expect(recordingMocks.startAutoRecordingForHuddle).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
  })

  it('retries auto-recording when the LiveKit webhook already opened the session', async () => {
    callsServiceMocks.openHuddleSession.mockResolvedValue(false)

    await confirmHuddleJoined({
      huddleId: 'huddle-1',
      userId: 'user-1',
      role: 'BUILDER',
    })

    expect(recordingMocks.startAutoRecordingForHuddle).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
    expect(socketMocks.emit).not.toHaveBeenCalled()
  })

  it('rejects users without conversation access before opening a session', async () => {
    vi.mocked(checkConversationAccess).mockResolvedValue({ ok: false } as never)

    await expect(
      confirmHuddleJoined({
        huddleId: 'huddle-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).rejects.toThrow('Not authorised for this conversation')

    expect(callsServiceMocks.openHuddleSession).not.toHaveBeenCalled()
    expect(recordingMocks.startAutoRecordingForHuddle).not.toHaveBeenCalled()
  })
})
