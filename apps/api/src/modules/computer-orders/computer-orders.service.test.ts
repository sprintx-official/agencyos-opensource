import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Prisma } from '@prisma/client'

const prisma = vi.hoisted(() => ({
  computerOrder: {
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  personalAccessToken: { findFirst: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma }))

import {
  cancelOrder,
  claimNextOrder,
  finishOrder,
  getComputerPresence,
  queueOrder,
  toOrderView,
  waitForNextOrder,
} from './computer-orders.service'

const base = {
  id: 'o1',
  userId: 'u1',
  instruction: 'run the tests',
  status: 'PENDING' as const,
  result: null,
  idempotencyKey: null,
  sentByClientId: 'client',
  claimedAt: null,
  completedAt: null,
  expiresAt: new Date('2026-12-18T10:15:00Z'),
  createdAt: new Date('2026-12-18T10:00:00Z'),
  updatedAt: new Date('2026-12-18T10:00:00Z'),
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('toOrderView', () => {
  it('shows a pending order past its expiry as expired', () => {
    expect(toOrderView(base, new Date('2026-12-18T10:20:00Z')).status).toBe('expired')
    expect(toOrderView(base, new Date('2026-12-18T10:05:00Z')).status).toBe('pending')
  })
})

describe('queueOrder', () => {
  it('returns the existing order for a repeated idempotency key', async () => {
    prisma.computerOrder.findUnique.mockResolvedValue(base)
    const order = await queueOrder({
      userId: 'u1',
      instruction: 'x',
      sentByClientId: 'c',
      idempotencyKey: 'k',
    })
    expect(order).toBe(base)
    expect(prisma.computerOrder.create).not.toHaveBeenCalled()
  })

  it('recovers from a duplicate-key race', async () => {
    prisma.computerOrder.findUnique.mockResolvedValue(null)
    prisma.computerOrder.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
    )
    prisma.computerOrder.findUniqueOrThrow.mockResolvedValue(base)
    expect(
      await queueOrder({
        userId: 'u1',
        instruction: 'x',
        sentByClientId: 'c',
        idempotencyKey: 'k',
      }),
    ).toBe(base)
  })

  it('creates an order that expires in 15 minutes', async () => {
    prisma.computerOrder.create.mockImplementation(async ({ data }) => ({ ...base, ...data }))
    const before = Date.now()
    const order = await queueOrder({ userId: 'u1', instruction: 'x', sentByClientId: 'c' })
    const ttl = order.expiresAt.getTime() - before
    expect(ttl).toBeGreaterThanOrEqual(15 * 60_000 - 50)
    expect(ttl).toBeLessThanOrEqual(15 * 60_000 + 50)
  })
})

describe('claimNextOrder', () => {
  it('claims the oldest pending order for that user only', async () => {
    prisma.computerOrder.findFirst.mockResolvedValue(base)
    prisma.computerOrder.updateMany.mockResolvedValue({ count: 1 })
    const order = await claimNextOrder('u1')
    expect(order?.status).toBe('WORKING')
    expect(prisma.computerOrder.findFirst.mock.calls[0][0].where.userId).toBe('u1')
    expect(prisma.computerOrder.updateMany.mock.calls[0][0].where).toEqual({
      id: 'o1',
      status: 'PENDING',
    })
  })

  it('moves on when another poller won the race', async () => {
    prisma.computerOrder.findFirst
      .mockResolvedValueOnce(base)
      .mockResolvedValueOnce({ ...base, id: 'o2' })
    prisma.computerOrder.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 })
    expect((await claimNextOrder('u1'))?.id).toBe('o2')
  })
})

describe('waitForNextOrder', () => {
  it('returns null at once when asked not to wait', async () => {
    prisma.computerOrder.findFirst.mockResolvedValue(null)
    expect(await waitForNextOrder('u1', 0, new AbortController().signal)).toBeNull()
    expect(prisma.computerOrder.findFirst).toHaveBeenCalledTimes(1)
  })
})

describe('finishOrder', () => {
  it('only finishes an order that is being worked on', async () => {
    prisma.computerOrder.updateMany.mockResolvedValue({ count: 0 })
    prisma.computerOrder.findFirst.mockResolvedValue({ id: 'o1' })
    expect(await finishOrder('u1', 'o1', { status: 'done', result: 'ok' })).toBe('not_working')
    prisma.computerOrder.findFirst.mockResolvedValue(null)
    expect(await finishOrder('u1', 'o1', { status: 'done', result: 'ok' })).toBe('not_found')
  })
})

describe('cancelOrder', () => {
  it('cancels only pending orders of the caller', async () => {
    prisma.computerOrder.updateMany.mockResolvedValue({ count: 1 })
    expect(await cancelOrder('u1', 'o1')).toEqual({ cancelled: true })
    const where = prisma.computerOrder.updateMany.mock.calls[0][0].where
    expect(where).toMatchObject({ id: 'o1', userId: 'u1', status: 'PENDING' })
  })
})

describe('getComputerPresence', () => {
  it('is online when a computer token was used in the last 90 seconds', async () => {
    const now = new Date('2026-12-18T10:00:00Z')
    prisma.personalAccessToken.findFirst.mockResolvedValue({
      lastUsedAt: new Date('2026-12-18T09:59:30Z'),
    })
    expect(await getComputerPresence('u1', now)).toEqual({
      setUp: true,
      online: true,
      lastSeenAt: '2026-12-18T09:59:30.000Z',
    })
    prisma.personalAccessToken.findFirst.mockResolvedValue(null)
    expect(await getComputerPresence('u1', now)).toEqual({
      setUp: false,
      online: false,
      lastSeenAt: null,
    })
  })
})
