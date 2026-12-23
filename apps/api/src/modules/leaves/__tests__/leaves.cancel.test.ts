import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import {
  approveRequest,
  cancelDecidedRequest,
  deleteCancelledRequest,
  rejectRequest,
} from '../leaves.approval.service'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

let userId: string
let approverId: string
let randomBuilderId: string

beforeAll(async () => {
  const u = await prisma.user.create({
    data: {
      email: `cn-u-${Date.now()}@test.local`,
      firstName: 'Ap',
      lastName: 'User',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  const a = await prisma.user.create({
    data: {
      email: `cn-a-${Date.now()}@test.local`,
      firstName: 'Ap',
      lastName: 'Approver',
      role: 'HR',
      passwordHash: 'x',
    },
  })
  userId = u.id
  approverId = a.id
  const rb = await prisma.user.create({
    data: {
      email: `cn-rb-${Date.now()}@test.local`,
      firstName: 'Rb',
      lastName: 'Builder',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  randomBuilderId = rb.id
})

afterAll(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.user.deleteMany({
    where: { id: { in: requireIds(userId, approverId, randomBuilderId) } },
  })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
})

async function seedPending(
  type: 'SICK' | 'CASUAL' | 'ANNUAL' | 'OTHER',
  kind: 'FULL_DAY' | 'HALF_DAY' | 'SHORT',
  startStr: string,
  endStr: string,
  extra: Partial<{ half: 'FIRST' | 'SECOND'; shortStart: string; shortEnd: string }> = {},
) {
  return prisma.leaveRequest.create({
    data: {
      userId,
      type,
      kind,
      half: extra.half ?? null,
      startDate: new Date(startStr),
      endDate: new Date(endStr),
      shortStart: extra.shortStart ?? null,
      shortEnd: extra.shortEnd ?? null,
      totalDays: kind === 'HALF_DAY' ? 0.5 : kind === 'SHORT' ? 0.25 : 1,
      reason: 'test',
      status: 'PENDING',
    },
  })
}

describe('cancelDecidedRequest', () => {
  it('cancels an APPROVED leave even when the employee worked that day', async () => {
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-04', '2026-05-04')
    await approveRequest(approverId, req.id)
    await prisma.attendanceRecord.update({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
      data: {
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-04T09:00:00Z'),
        checkedOutAt: new Date('2026-05-04T17:00:00Z'),
      },
    })

    await cancelDecidedRequest(approverId, req.id)

    const after = await prisma.leaveRequest.findUnique({ where: { id: req.id } })
    expect(after?.status).toBe('CANCELLED')
    const rec = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
    })
    expect(rec?.status).toBe('CLOSED')
    expect(rec?.checkedInAt).toEqual(new Date('2026-05-04T09:00:00Z'))
    expect(rec?.leaveRequestId).toBeNull()
  })

  it('cancels a REJECTED leave and leaves attendance untouched', async () => {
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-06', '2026-05-06')
    await rejectRequest(approverId, req.id, 'no')

    await cancelDecidedRequest(approverId, req.id)

    const after = await prisma.leaveRequest.findUnique({ where: { id: req.id } })
    expect(after?.status).toBe('CANCELLED')
    const records = await prisma.attendanceRecord.findMany({ where: { userId } })
    expect(records).toHaveLength(0)
  })

  it('refuses to cancel a PENDING request', async () => {
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-08', '2026-05-08')
    await expect(cancelDecidedRequest(approverId, req.id)).rejects.toThrow(/approved or rejected/i)
  })
})

describe('deleteCancelledRequest', () => {
  it('permanently removes a CANCELLED request but keeps the worked attendance', async () => {
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-04', '2026-05-04')
    await approveRequest(approverId, req.id)
    await prisma.attendanceRecord.update({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
      data: {
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-04T09:00:00Z'),
        checkedOutAt: new Date('2026-05-04T17:00:00Z'),
      },
    })
    await cancelDecidedRequest(approverId, req.id)

    await deleteCancelledRequest(approverId, req.id)

    expect(await prisma.leaveRequest.findUnique({ where: { id: req.id } })).toBeNull()
    const rec = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
    })
    expect(rec?.status).toBe('CLOSED')
    expect(rec?.leaveRequestId).toBeNull()
  })

  it('refuses to delete an APPROVED request', async () => {
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-06', '2026-05-06')
    await approveRequest(approverId, req.id)
    await expect(deleteCancelledRequest(approverId, req.id)).rejects.toThrow(/cancelled/i)
    expect(await prisma.leaveRequest.findUnique({ where: { id: req.id } })).not.toBeNull()
  })

  it('refuses to delete a PENDING request', async () => {
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-08', '2026-05-08')
    await expect(deleteCancelledRequest(approverId, req.id)).rejects.toThrow(/cancelled/i)
  })
})
