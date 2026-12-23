import { Prisma, type ComputerOrder } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

export const COMPUTER_SCOPE = 'computer:receive'
const ORDER_TTL_MS = 15 * 60_000
const ONLINE_WINDOW_MS = 90_000
export const MAX_WAIT_SECONDS = 25
const CLAIM_POLL_MS = 2_000

export type OrderView = {
  orderId: string
  instruction: string
  status: 'pending' | 'working' | 'done' | 'failed' | 'cancelled' | 'expired'
  result: string | null
  sentAt: string
  pickedUpAt: string | null
  finishedAt: string | null
}

export function toOrderView(order: ComputerOrder, now = new Date()): OrderView {
  const expired = order.status === 'PENDING' && order.expiresAt <= now
  return {
    orderId: order.id,
    instruction: order.instruction,
    status: expired ? 'expired' : (order.status.toLowerCase() as OrderView['status']),
    result: order.result,
    sentAt: order.createdAt.toISOString(),
    pickedUpAt: order.claimedAt?.toISOString() ?? null,
    finishedAt: order.completedAt?.toISOString() ?? null,
  }
}

export async function getComputerPresence(userId: string, now = new Date()) {
  const token = await prisma.personalAccessToken.findFirst({
    where: {
      userId,
      revokedAt: null,
      scopes: { has: COMPUTER_SCOPE },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: { lastUsedAt: { sort: 'desc', nulls: 'last' } },
    select: { lastUsedAt: true },
  })
  const lastSeenAt = token?.lastUsedAt ?? null
  return {
    setUp: !!token,
    online: !!lastSeenAt && now.getTime() - lastSeenAt.getTime() < ONLINE_WINDOW_MS,
    lastSeenAt: lastSeenAt?.toISOString() ?? null,
  }
}

export async function queueOrder(params: {
  userId: string
  instruction: string
  sentByClientId: string
  idempotencyKey?: string
}): Promise<ComputerOrder> {
  const { userId, idempotencyKey } = params
  if (idempotencyKey) {
    const existing = await prisma.computerOrder.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
    })
    if (existing) return existing
  }
  try {
    return await prisma.computerOrder.create({
      data: {
        userId,
        instruction: params.instruction,
        sentByClientId: params.sentByClientId,
        idempotencyKey: idempotencyKey ?? null,
        expiresAt: new Date(Date.now() + ORDER_TTL_MS),
      },
    })
  } catch (err) {
    if (
      idempotencyKey &&
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      return prisma.computerOrder.findUniqueOrThrow({
        where: { userId_idempotencyKey: { userId, idempotencyKey } },
      })
    }
    throw err
  }
}

export async function listOrders(userId: string, opts: { orderId?: string; limit: number }) {
  return prisma.computerOrder.findMany({
    where: { userId, ...(opts.orderId ? { id: opts.orderId } : {}) },
    orderBy: { createdAt: 'desc' },
    take: opts.orderId ? 1 : opts.limit,
  })
}

export async function cancelOrder(userId: string, orderId: string) {
  const updated = await prisma.computerOrder.updateMany({
    where: { id: orderId, userId, status: 'PENDING', expiresAt: { gt: new Date() } },
    data: { status: 'CANCELLED', completedAt: new Date() },
  })
  if (updated.count === 1) return { cancelled: true as const }
  const order = await prisma.computerOrder.findFirst({ where: { id: orderId, userId } })
  return { cancelled: false as const, order }
}

export async function claimNextOrder(userId: string): Promise<ComputerOrder | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const now = new Date()
    const next = await prisma.computerOrder.findFirst({
      where: { userId, status: 'PENDING', expiresAt: { gt: now } },
      orderBy: { createdAt: 'asc' },
    })
    if (!next) return null
    const claimed = await prisma.computerOrder.updateMany({
      where: { id: next.id, status: 'PENDING' },
      data: { status: 'WORKING', claimedAt: now },
    })
    if (claimed.count === 1) return { ...next, status: 'WORKING', claimedAt: now }
  }
  return null
}

export async function releaseOrder(orderId: string) {
  await prisma.computerOrder.updateMany({
    where: { id: orderId, status: 'WORKING' },
    data: { status: 'PENDING', claimedAt: null },
  })
}

export async function waitForNextOrder(
  userId: string,
  waitSeconds: number,
  signal: AbortSignal,
): Promise<ComputerOrder | null> {
  const deadline = Date.now() + waitSeconds * 1000
  while (!signal.aborted) {
    const order = await claimNextOrder(userId)
    if (order || Date.now() + CLAIM_POLL_MS > deadline) return order
    await new Promise((resolve) => setTimeout(resolve, CLAIM_POLL_MS))
  }
  return null
}

export async function finishOrder(
  userId: string,
  orderId: string,
  outcome: { status: 'done' | 'failed'; result: string },
) {
  const updated = await prisma.computerOrder.updateMany({
    where: { id: orderId, userId, status: 'WORKING' },
    data: {
      status: outcome.status === 'done' ? 'DONE' : 'FAILED',
      result: outcome.result,
      completedAt: new Date(),
    },
  })
  if (updated.count === 1) return 'finished' as const
  const exists = await prisma.computerOrder.findFirst({
    where: { id: orderId, userId },
    select: { id: true },
  })
  return exists ? ('not_working' as const) : ('not_found' as const)
}
