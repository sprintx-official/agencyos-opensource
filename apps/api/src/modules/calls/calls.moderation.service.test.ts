import { describe, expect, it, vi, beforeEach } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import {
  endHuddleForEveryone,
  forceMuteParticipant,
  removeFromCall,
} from './calls.moderation.service'
import { adminMuteParticipant, deleteRoom, removeParticipant } from './calls.livekit-client'
import { markRecipientRemoved } from './calls.incoming.service'
import { closeHuddleSession, endHuddle } from './calls.service'

const mocks = vi.hoisted(() => ({
  emit: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    huddle: {
      findUnique: vi.fn(),
    },
    huddleSession: {
      count: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/conversation-access', () => ({
  checkConversationAccess: vi.fn(),
}))

vi.mock('./calls.livekit-client', () => ({
  adminMuteParticipant: vi.fn(),
  removeParticipant: vi.fn(),
  deleteRoom: vi.fn(),
}))

vi.mock('../../shared/socket/index', () => ({
  getIO: () => ({ to: () => ({ emit: mocks.emit }) }),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    warn: vi.fn(),
  },
}))

vi.mock('./calls.service', () => ({
  endHuddle: vi.fn(),
  closeHuddleSession: vi.fn(),
  CallsAuthError: class CallsAuthError extends Error {},
  CallsNotFoundError: class CallsNotFoundError extends Error {},
}))

vi.mock('./calls.incoming.service', () => ({
  markRecipientRemoved: vi.fn(),
}))

describe('calls moderation service', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
    })
    vi.mocked(checkConversationAccess).mockResolvedValue({ ok: true, conversation: {} } as never)
    vi.mocked(adminMuteParticipant).mockResolvedValue(true)
    vi.mocked(closeHuddleSession).mockResolvedValue(true)
    vi.mocked(markRecipientRemoved).mockResolvedValue(undefined)
    vi.mocked(prisma.huddleSession.count).mockResolvedValue(1)
  })

  it('does not let an admin force-mute themselves', async () => {
    await expect(
      forceMuteParticipant({
        huddleId: 'huddle-1',
        callerUserId: 'admin-1',
        callerRole: 'OWNER',
        targetUserId: 'admin-1',
      }),
    ).rejects.toThrow('Cannot moderate yourself')

    expect(adminMuteParticipant).not.toHaveBeenCalled()
  })

  it('does not let an admin remove themselves from the call', async () => {
    await expect(
      removeFromCall({
        huddleId: 'huddle-1',
        callerUserId: 'admin-1',
        callerRole: 'OWNER',
        targetUserId: 'admin-1',
      }),
    ).rejects.toThrow('Cannot moderate yourself')

    expect(removeParticipant).not.toHaveBeenCalled()
  })

  it('returns true and broadcasts force-muted when LiveKit muted a microphone track', async () => {
    const muted = await forceMuteParticipant({
      huddleId: 'huddle-1',
      callerUserId: 'admin-1',
      callerRole: 'OWNER',
      targetUserId: 'user-2',
    })

    expect(muted).toBe(true)
    expect(adminMuteParticipant).toHaveBeenCalledWith('room-1', 'user-2')
    expect(mocks.emit).toHaveBeenCalledWith('call:force_muted', {
      huddleId: 'huddle-1',
      userId: 'user-2',
    })
  })

  it('does not broadcast force-muted when LiveKit found no microphone track to mute', async () => {
    vi.mocked(adminMuteParticipant).mockResolvedValue(false)

    const muted = await forceMuteParticipant({
      huddleId: 'huddle-1',
      callerUserId: 'admin-1',
      callerRole: 'OWNER',
      targetUserId: 'user-2',
    })

    expect(muted).toBe(false)
    expect(adminMuteParticipant).toHaveBeenCalledWith('room-1', 'user-2')
    expect(mocks.emit).not.toHaveBeenCalledWith('call:force_muted', expect.anything())
  })

  it('marks removed participants and closes their open huddle session', async () => {
    await removeFromCall({
      huddleId: 'huddle-1',
      callerUserId: 'admin-1',
      callerRole: 'OWNER',
      targetUserId: 'user-2',
    })

    expect(removeParticipant).toHaveBeenCalledWith('room-1', 'user-2')
    expect(markRecipientRemoved).toHaveBeenCalledWith('huddle-1', 'user-2')
    expect(closeHuddleSession).toHaveBeenCalledWith({ huddleId: 'huddle-1', userId: 'user-2' })
  })

  it('persists removal locally even when LiveKit removal fails', async () => {
    vi.mocked(removeParticipant).mockRejectedValue(new Error('participant not found'))

    await removeFromCall({
      huddleId: 'huddle-1',
      callerUserId: 'admin-1',
      callerRole: 'OWNER',
      targetUserId: 'user-2',
    })

    expect(markRecipientRemoved).toHaveBeenCalledWith('huddle-1', 'user-2')
    expect(closeHuddleSession).toHaveBeenCalledWith({ huddleId: 'huddle-1', userId: 'user-2' })
    expect(removeParticipant).toHaveBeenCalledWith('room-1', 'user-2')
  })

  it('ends the huddle when removing the participant leaves no open sessions', async () => {
    vi.mocked(prisma.huddleSession.count).mockResolvedValue(0)

    await removeFromCall({
      huddleId: 'huddle-1',
      callerUserId: 'admin-1',
      callerRole: 'OWNER',
      targetUserId: 'user-2',
    })

    expect(prisma.huddleSession.count).toHaveBeenCalledWith({
      where: { huddleId: 'huddle-1', leftAt: null },
    })
    expect(endHuddle).toHaveBeenCalledWith('huddle-1')
  })

  it('blocks ending a huddle for everyone when the caller cannot access the conversation', async () => {
    vi.mocked(checkConversationAccess).mockResolvedValue({ ok: false } as never)

    await expect(
      endHuddleForEveryone({
        huddleId: 'huddle-1',
        callerUserId: 'admin-1',
        callerRole: 'OWNER',
      }),
    ).rejects.toThrow('Not authorised for this conversation')

    expect(endHuddle).not.toHaveBeenCalled()
    expect(deleteRoom).not.toHaveBeenCalled()
  })
})
