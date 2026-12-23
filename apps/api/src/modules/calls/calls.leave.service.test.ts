import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { leaveHuddle } from './calls.leave.service'

const callsServiceMocks = vi.hoisted(() => ({
  closeHuddleSession: vi.fn(),
  endHuddle: vi.fn(),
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

vi.mock('./calls.service', () => ({
  CallsAuthError: class CallsAuthError extends Error {},
  CallsNotFoundError: class CallsNotFoundError extends Error {},
  closeHuddleSession: callsServiceMocks.closeHuddleSession,
  endHuddle: callsServiceMocks.endHuddle,
}))

vi.mock('../../shared/socket/index', () => ({
  getIO: () => ({ to: () => ({ emit: vi.fn() }) }),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    warn: vi.fn(),
  },
}))

describe('leaveHuddle authorization', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ACTIVE',
    })
    callsServiceMocks.closeHuddleSession.mockResolvedValue(true)
    vi.mocked(prisma.huddleSession.count).mockResolvedValue(0)
    vi.mocked(checkConversationAccess).mockResolvedValue({ ok: true } as never)
  })

  it('rejects leave signals from users without conversation access before changing session state', async () => {
    vi.mocked(checkConversationAccess).mockResolvedValue({
      ok: false,
      conversation: {
        id: 'conversation-1',
        type: 'DIRECT',
        projectId: null,
        accountId: null,
        deletedAt: null,
      },
      reason: 'forbidden',
    })

    await expect(
      leaveHuddle({
        huddleId: 'huddle-1',
        userId: 'intruder-1',
        role: 'BUILDER',
      } as never),
    ).rejects.toThrow('Not authorised for this conversation')

    expect(callsServiceMocks.closeHuddleSession).not.toHaveBeenCalled()
    expect(callsServiceMocks.endHuddle).not.toHaveBeenCalled()
  })

  it('ends the huddle when the last session leaves a scheduled meeting before its planned end', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ACTIVE',
      meetingId: 'meeting-1',
    } as never)

    await leaveHuddle({ huddleId: 'huddle-1', userId: 'user-1', role: 'BUILDER' })

    expect(callsServiceMocks.endHuddle).toHaveBeenCalledWith('huddle-1', {
      requireNoOpenSessions: true,
    })
  })

  it('ends an ad-hoc huddle when the last session leaves', async () => {
    await leaveHuddle({ huddleId: 'huddle-1', userId: 'user-1', role: 'BUILDER' })

    expect(callsServiceMocks.endHuddle).toHaveBeenCalledWith('huddle-1', {
      requireNoOpenSessions: true,
    })
  })
})
