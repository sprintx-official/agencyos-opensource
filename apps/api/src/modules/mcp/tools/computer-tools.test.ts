import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  queueOrder: vi.fn(),
  getComputerPresence: vi.fn(),
  listOrders: vi.fn(),
  cancelOrder: vi.fn(),
}))

vi.mock('../../computer-orders/computer-orders.service', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...service,
}))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { sendToMyComputerTool } from './send-to-my-computer'
import { getMyComputerOrdersTool } from './get-my-computer-orders'
import { cancelComputerOrderTool } from './cancel-computer-order'
import { toolsForContext } from '../mcp.server'

const me = { patId: 'client-1', userId: 'u1', role: 'BUILDER', scopes: ['bd:read'] }
const order = {
  id: '6f1c8a52-1f4e-4d3a-9c55-2b0f3e8d7a10',
  userId: 'u1',
  instruction: 'run the tests',
  status: 'PENDING',
  result: null,
  idempotencyKey: null,
  sentByClientId: 'client-1',
  claimedAt: null,
  completedAt: null,
  expiresAt: new Date(Date.now() + 60_000),
  createdAt: new Date(),
  updatedAt: new Date(),
}
const presence = { setUp: true, online: true, lastSeenAt: new Date().toISOString() }

beforeEach(() => {
  vi.clearAllMocks()
  service.getComputerPresence.mockResolvedValue(presence)
})

describe('computer order tools', () => {
  it('queues the order for the caller and reports whether the computer is online', async () => {
    service.queueOrder.mockResolvedValue(order)
    const result = await sendToMyComputerTool.run({ instruction: 'run the tests' }, me)
    expect(service.queueOrder).toHaveBeenCalledWith({
      userId: 'u1',
      instruction: 'run the tests',
      idempotencyKey: undefined,
      sentByClientId: 'client-1',
    })
    expect(result).toMatchObject({
      ok: true,
      data: { orderId: order.id, status: 'pending', computer: presence },
    })
  })

  it('refuses shared assistant connections', async () => {
    const result = await sendToMyComputerTool.run(
      { instruction: 'x' },
      { ...me, scopes: ['bd:read', 'bd:redact-finance'] },
    )
    expect(result).toMatchObject({ ok: false, error: { code: 'access_denied' } })
    expect(service.queueOrder).not.toHaveBeenCalled()
  })

  it('returns not_found for an unknown order id', async () => {
    service.listOrders.mockResolvedValue([])
    const result = await getMyComputerOrdersTool.run({ orderId: order.id }, me)
    expect(result).toMatchObject({ ok: false, error: { code: 'not_found' } })
  })

  it('explains why a started order cannot be cancelled', async () => {
    service.cancelOrder.mockResolvedValue({
      cancelled: false,
      order: { ...order, status: 'WORKING' },
    })
    const result = await cancelComputerOrderTool.run({ orderId: order.id }, me)
    expect(result).toMatchObject({ ok: false, error: { details: { status: 'working' } } })
  })

  it('offers the tools to personal connections only', () => {
    const names = (ctx: typeof me) => toolsForContext(ctx).map((t) => t.name)
    expect(names(me)).toContain('send_to_my_computer')
    expect(names({ ...me, role: 'OWNER' })).toContain('get_my_computer_orders')
    expect(names({ ...me, scopes: ['bd:read', 'bd:redact-finance'] })).not.toContain(
      'send_to_my_computer',
    )
  })
})
