import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  mocks,
  huddleFindFirstMock,
  huddleSessionFindFirstMock,
  huddleSessionUpdateManyMock,
  applyDefaultMocks,
} from './calls.service.test-support'
import { prisma } from '../../shared/lib/prisma'
import { ringConversationMembers } from '../../shared/socket/call-broadcast'
import { joinOrStartHuddle } from './calls.service'
import { leaveHuddle } from './calls.leave.service'

const ACTIVE_HUDDLE = {
  id: 'huddle-1',
  conversationId: 'conversation-1',
  startedById: 'user-1',
  livekitRoom: 'room-1',
  status: 'ACTIVE' as const,
  startedAt: new Date('2026-06-15T12:00:00.000Z'),
  callKind: 'AUDIO' as const,
  meetingId: null,
  recordingEgressId: null,
  meeting: null,
}

describe('redialling into a huddle that is still ACTIVE', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
  })

  it('rings again when the caller dials without naming a huddle', async () => {
    huddleFindFirstMock.mockResolvedValue(ACTIVE_HUDDLE)
    vi.mocked(prisma.conversation.findUnique).mockResolvedValue({
      id: 'conversation-1',
      title: 'General',
      type: 'DIRECT',
      projectId: null,
      accountId: null,
      deletedAt: null,
      project: null,
    } as never)
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      avatarUrl: null,
    } as never)

    const result = await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    expect(result.isNew).toBe(false)
    await vi.waitFor(() => expect(ringConversationMembers).toHaveBeenCalled())
  })

  it('does not ring when answering, which names the huddle explicitly', async () => {
    huddleFindFirstMock.mockResolvedValue(ACTIVE_HUDDLE)
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(ACTIVE_HUDDLE)

    await joinOrStartHuddle({
      userId: 'user-2',
      role: 'OWNER',
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
    })

    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(ringConversationMembers).not.toHaveBeenCalled()
  })
})

describe('hanging up a call that never connected', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
  })

  it('still ends the huddle when the caller never opened a session', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(ACTIVE_HUDDLE)
    huddleSessionFindFirstMock.mockResolvedValue(null)
    huddleSessionUpdateManyMock.mockResolvedValue({ count: 0 })

    await leaveHuddle({ huddleId: 'huddle-1', userId: 'user-1', role: 'OWNER' })

    expect(mocks.txHuddleUpdateMany).toHaveBeenCalled()
  })
})
