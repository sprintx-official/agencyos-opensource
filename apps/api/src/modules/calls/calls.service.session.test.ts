import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  mocks,
  huddleSessionCreateMock,
  huddleSessionFindFirstMock,
  huddleSessionUpdateManyMock,
  applyDefaultMocks,
} from './calls.service.test-support'
import { prisma } from '../../shared/lib/prisma'
import { markRecipientJoined } from './calls.incoming.service'
import { closeHuddleSession, openHuddleSession } from './calls.service'

describe('calls service lifecycle reliability - open/closeHuddleSession', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
  })

  it('does not recreate an open session for a removed participant webhook', async () => {
    const now = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.huddleRecipient.findUnique).mockResolvedValue({
      id: 'recipient-1',
      huddleId: 'huddle-1',
      userId: 'user-1',
      status: 'REMOVED',
      createdAt: now,
      updatedAt: now,
    })

    const opened = await openHuddleSession({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(opened).toBe(false)
    expect(huddleSessionFindFirstMock).not.toHaveBeenCalled()
    expect(huddleSessionCreateMock).not.toHaveBeenCalled()
    expect(markRecipientJoined).not.toHaveBeenCalled()
  })

  it('does not recreate an open session when removal lands after the precheck but before session insert', async () => {
    const now = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.huddleRecipient.findUnique).mockResolvedValue(null)
    mocks.txHuddleRecipientFindUnique.mockResolvedValue({
      id: 'recipient-1',
      huddleId: 'huddle-1',
      userId: 'user-1',
      status: 'REMOVED',
      createdAt: now,
      updatedAt: now,
    })

    const opened = await openHuddleSession({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(opened).toBe(false)
    expect(mocks.txExecuteRawUnsafe).toHaveBeenCalledWith(
      `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`,
      'huddle-session:huddle-1:user-1',
    )
    expect(mocks.txExecuteRawUnsafe).toHaveBeenCalledWith(
      `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`,
      'huddle-lifecycle:huddle-1',
    )
    expect(mocks.txHuddleRecipientFindUnique).toHaveBeenCalledWith({
      where: { huddleId_userId: { huddleId: 'huddle-1', userId: 'user-1' } },
      select: { status: true },
    })
    expect(mocks.txHuddleSessionCreate).not.toHaveBeenCalled()
    expect(markRecipientJoined).not.toHaveBeenCalled()
  })

  it('does not create a duplicate open session for the same user and huddle', async () => {
    mocks.txHuddleSessionFindFirst.mockResolvedValue({
      id: 'session-1',
      huddleId: 'huddle-1',
      userId: 'user-1',
      joinedAt: new Date(),
      leftAt: null,
    })

    const opened = await openHuddleSession({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(opened).toBe(false)
    expect(mocks.txHuddleSessionCreate).not.toHaveBeenCalled()
    expect(markRecipientJoined).toHaveBeenCalledWith('huddle-1', 'user-1')
  })

  it('creates a new open session and reports that participant state changed', async () => {
    mocks.txHuddleSessionFindFirst.mockResolvedValue(null)
    mocks.txHuddleSessionCreate.mockResolvedValue({
      id: 'session-1',
      huddleId: 'huddle-1',
      userId: 'user-1',
      joinedAt: new Date(),
      leftAt: null,
    })

    const opened = await openHuddleSession({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(opened).toBe(true)
    expect(mocks.txHuddleSessionCreate).toHaveBeenCalledWith({
      data: { huddleId: 'huddle-1', userId: 'user-1' },
    })
    expect(markRecipientJoined).toHaveBeenCalledWith('huddle-1', 'user-1')
  })

  it('serializes session opening per huddle and user before checking for an existing open session', async () => {
    mocks.txHuddleSessionFindFirst.mockResolvedValue(null)

    await openHuddleSession({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(prisma.$transaction).toHaveBeenCalledOnce()
    expect(mocks.txExecuteRawUnsafe).toHaveBeenCalledWith(
      `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`,
      'huddle-session:huddle-1:user-1',
    )
    expect(mocks.txHuddleSessionFindFirst).toHaveBeenCalledWith({
      where: { huddleId: 'huddle-1', userId: 'user-1', leftAt: null },
      select: { id: true },
    })
    expect(mocks.txHuddleSessionCreate).toHaveBeenCalledWith({
      data: { huddleId: 'huddle-1', userId: 'user-1' },
    })
  })

  it('closes all open sessions for a user and reports whether anything changed', async () => {
    huddleSessionUpdateManyMock.mockResolvedValue({ count: 2 })

    const closed = await closeHuddleSession({ huddleId: 'huddle-1', userId: 'user-1' })

    expect(closed).toBe(true)
    expect(huddleSessionUpdateManyMock).toHaveBeenCalledWith({
      where: { huddleId: 'huddle-1', userId: 'user-1', leftAt: null },
      data: { leftAt: expect.any(Date) },
    })
  })
})
