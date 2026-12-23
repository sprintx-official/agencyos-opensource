import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getIO } from '../../shared/socket/index'
import { sendDataToRoom } from './calls.livekit-client'
import {
  createRingingRecipients,
  declineHuddle,
  getIncomingHuddles,
  markRecipientJoined,
  markStaleRingingMissed,
} from './calls.incoming.service'
import { notifyMissedCall } from './calls.missed-notify'
const hashRingingReceipt = (receipt: string) => createHash('sha256').update(receipt).digest('hex')

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    huddle: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    huddleRecipient: {
      createMany: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
  },
}))

describe('createRingingRecipients', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([])
    vi.mocked(prisma.huddleRecipient.createMany).mockResolvedValue({ count: 0 } as never)
    vi.mocked(prisma.huddleRecipient.updateMany).mockResolvedValue({ count: 0 } as never)
  })

  it('stores only a hash for a random receipt per calling recipient', async () => {
    let created: { userId: string; ringingReceiptHash: string }[] = []
    vi.mocked(prisma.huddleRecipient.createMany).mockImplementation(async (args: never) => {
      created = (args as { data: { userId: string; ringingReceiptHash: string }[] }).data
      return { count: created.length }
    })
    // Re-read after createMany: nothing else won the race, so every row we just
    // inserted comes back with the hash we stored for it.
    vi.mocked(prisma.huddleRecipient.findMany)
      .mockResolvedValueOnce([]) // existing-rows check
      .mockImplementationOnce(async () => created as never)

    const recipients = await createRingingRecipients('huddle-1', ['user-1', 'user-2'])

    expect(recipients).toHaveLength(2)
    expect(recipients[0].ringingReceipt).not.toBe(recipients[1].ringingReceipt)
    expect(prisma.huddleRecipient.createMany).toHaveBeenCalledWith({
      data: recipients.map((recipient) => ({
        huddleId: 'huddle-1',
        userId: recipient.userId,
        status: 'CALLING',
        ringingReceiptHash: hashRingingReceipt(recipient.ringingReceipt),
      })),
      skipDuplicates: true,
    })
    expect(prisma.huddleRecipient.updateMany).not.toHaveBeenCalled()
  })

  it('does not confirm a recipient whose insert lost the race to a concurrent redial', async () => {
    // Someone else's createMany won for user-2 (skipDuplicates silently dropped ours),
    // so the re-read comes back with a hash that doesn't match the receipt we generated.
    vi.mocked(prisma.huddleRecipient.createMany).mockResolvedValue({ count: 1 } as never)
    vi.mocked(prisma.huddleRecipient.findMany)
      .mockResolvedValueOnce([])
      .mockImplementationOnce(async () => [
        { userId: 'user-2', ringingReceiptHash: 'someone-elses-hash' },
      ])

    const recipients = await createRingingRecipients('huddle-1', ['user-2'])

    expect(recipients).toEqual([])
  })

  it('re-rings a recipient who already missed or declined the first dial', async () => {
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([
      { userId: 'user-1', status: 'MISSED' },
      { userId: 'user-2', status: 'DECLINED' },
    ] as never)
    vi.mocked(prisma.huddleRecipient.updateMany).mockResolvedValue({ count: 1 } as never)

    const recipients = await createRingingRecipients('huddle-1', ['user-1', 'user-2'])

    expect(recipients.map((r) => r.userId)).toEqual(['user-1', 'user-2'])
    // the settled row is reset, including createdAt, so the 45s miss sweep restarts; the
    // WHERE re-checks status so a concurrent reset of the same row can't be overwritten
    expect(prisma.huddleRecipient.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { in: ['MISSED', 'DECLINED', 'BUSY'] } }),
        data: expect.objectContaining({ status: 'CALLING', createdAt: expect.any(Date) }),
      }),
    )
    expect(prisma.huddleRecipient.createMany).not.toHaveBeenCalled()
  })

  it('does not confirm a reset that lost the race (status no longer settled)', async () => {
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([
      { userId: 'user-1', status: 'MISSED' },
    ] as never)
    // A concurrent call already reset this row first, so the conditional updateMany
    // matches 0 rows.
    vi.mocked(prisma.huddleRecipient.updateMany).mockResolvedValue({ count: 0 } as never)

    const recipients = await createRingingRecipients('huddle-1', ['user-1'])

    expect(recipients).toEqual([])
  })

  it('leaves a recipient who is already ringing or in the call untouched', async () => {
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([
      { userId: 'user-1', status: 'RINGING' },
      { userId: 'user-2', status: 'JOINED' },
      { userId: 'user-3', status: 'REMOVED' },
    ] as never)

    const recipients = await createRingingRecipients('huddle-1', ['user-1', 'user-2', 'user-3'])

    expect(recipients).toEqual([])
    expect(prisma.huddleRecipient.createMany).not.toHaveBeenCalled()
    expect(prisma.huddleRecipient.updateMany).not.toHaveBeenCalled()
  })
})

const socketMocks = vi.hoisted(() => ({
  emit: vi.fn(),
  to: vi.fn(),
}))

vi.mock('../../shared/socket/index', () => ({
  getIO: vi.fn(() => ({
    to: socketMocks.to,
  })),
}))

vi.mock('./calls.missed-notify', () => ({ notifyMissedCall: vi.fn() }))
vi.mock('./calls.livekit-client', () => ({
  sendDataToRoom: vi.fn(),
}))

vi.mock('../../shared/lib/avatar', () => ({
  signAvatarUrl: vi.fn(async (value) => value),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
  },
}))

describe('declineHuddle', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    socketMocks.to.mockReturnValue({ emit: socketMocks.emit })
    vi.mocked(sendDataToRoom).mockResolvedValue(undefined)
  })

  it('does not emit decline or cancel events when the user is not a ringing recipient', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      startedById: 'starter-1',
      status: 'ACTIVE',
      conversation: { type: 'DIRECT' },
    })
    vi.mocked(prisma.huddleRecipient.updateMany).mockResolvedValue({ count: 0 })

    await declineHuddle({ huddleId: 'huddle-1', userId: 'intruder-1' })

    expect(getIO).not.toHaveBeenCalled()
    expect(socketMocks.emit).not.toHaveBeenCalled()
  })

  it('does not end a group huddle when one recipient declines', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValueOnce({
      id: 'huddle-1',
      startedById: 'starter-1',
      status: 'ACTIVE',
      conversation: { type: 'CHANNEL' },
    } as never)
    vi.mocked(prisma.huddle.findUnique).mockResolvedValueOnce({
      livekitRoom: 'room-1',
      conversationId: 'conversation-1',
    } as never)
    vi.mocked(prisma.huddleRecipient.updateMany).mockResolvedValue({ count: 1 })

    await declineHuddle({ huddleId: 'huddle-1', userId: 'user-2' })

    expect(socketMocks.emit).not.toHaveBeenCalledWith('call:declined', expect.anything())
  })
})

describe('markRecipientJoined', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      livekitRoom: 'room-1',
    })
  })

  it('marks any non-removed recipient as joined when they enter the huddle', async () => {
    vi.mocked(prisma.huddleRecipient.updateMany).mockResolvedValue({ count: 1 })
    vi.mocked(sendDataToRoom).mockResolvedValue(undefined)

    await markRecipientJoined('huddle-1', 'user-1')

    expect(prisma.huddleRecipient.updateMany).toHaveBeenCalledWith({
      where: {
        huddleId: 'huddle-1',
        userId: 'user-1',
        status: { in: ['CALLING', 'RINGING', 'ANSWERING'] },
      },
      data: { status: 'JOINED' },
    })
    expect(sendDataToRoom).toHaveBeenCalledWith('room-1', {
      type: 'recipient:update',
      huddleId: 'huddle-1',
      userId: 'user-1',
      status: 'JOINED',
    })
  })
})

describe('markStaleRingingMissed', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    socketMocks.to.mockReturnValue({ emit: socketMocks.emit })
    vi.mocked(sendDataToRoom).mockResolvedValue(undefined)
  })

  it('expires both undelivered calling and displayed ringing recipients', async () => {
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([
      { huddleId: 'huddle-1', userId: 'user-1' },
    ] as never)
    vi.mocked(prisma.huddleRecipient.updateMany).mockResolvedValue({ count: 1 })
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({ livekitRoom: 'room-1' } as never)

    await markStaleRingingMissed()

    expect(prisma.huddleRecipient.findMany).toHaveBeenCalledWith({
      where: {
        huddle: { status: 'ACTIVE' },
        OR: [
          { status: { in: ['CALLING', 'RINGING'] }, createdAt: { lt: expect.any(Date) } },
          { status: 'ANSWERING', updatedAt: { lt: expect.any(Date) } },
        ],
      },
      select: { huddleId: true, userId: true },
      take: 200,
    })
    expect(prisma.huddleRecipient.updateMany).toHaveBeenCalledWith({
      where: {
        huddleId: 'huddle-1',
        userId: 'user-1',
        status: { in: ['CALLING', 'RINGING', 'ANSWERING'] },
      },
      data: { status: 'MISSED' },
    })
    expect(notifyMissedCall).toHaveBeenCalledWith('huddle-1', ['user-1'])
  })
})

describe('getIncomingHuddles', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns scheduled meeting rings even when the recipient is the huddle starter', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      {
        id: 'huddle-1',
        callKind: 'VIDEO',
        meetingId: 'meeting-1',
        conversationId: 'conversation-1',
        conversation: {
          title: 'Daily Opening',
          projectId: null,
          type: 'CHANNEL',
          project: null,
        },
        startedBy: {
          id: 'owner-1',
          firstName: 'Olivia',
          lastName: 'Owner',
          avatarUrl: null,
        },
      },
    ] as never)

    await expect(getIncomingHuddles('owner-1')).resolves.toEqual([
      {
        huddleId: 'huddle-1',
        callKind: 'video',
        conversationId: 'conversation-1',
        conversationName: 'Daily Opening',
        projectId: null,
        meetingId: 'meeting-1',
        startedBy: {
          id: 'owner-1',
          name: 'Olivia Owner',
          avatarUrl: null,
        },
      },
    ])

    expect(prisma.huddle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({
          startedById: { not: 'owner-1' },
        }),
      }),
    )
  })

  it('does not notify when the recipient was already moved off a ringing status', async () => {
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([
      { huddleId: 'huddle-1', userId: 'user-1' },
    ] as never)
    vi.mocked(prisma.huddleRecipient.updateMany).mockResolvedValue({ count: 0 })

    await markStaleRingingMissed()

    expect(notifyMissedCall).not.toHaveBeenCalled()
  })
})
