import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { applyLeave, cancelMyRequest, getBalance, listMyRequests } from '../leaves.service'
import { normalizeShortPolicy } from '../leaves.policy'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

let userId: string

beforeAll(async () => {
  const u = await prisma.user.create({
    data: {
      email: `lv-svc-${Date.now()}@test.local`,
      firstName: 'Lv',
      lastName: 'Svc',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = u.id
})

afterAll(async () => {
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveAllocation.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveAllocation.deleteMany({ where: { userId: requireId(userId) } })
})

async function seedAllocation(
  year: number,
  type: 'SICK' | 'CASUAL' | 'ANNUAL' | 'OTHER',
  total: number,
) {
  await prisma.leaveAllocation.create({
    data: { userId, year, type, totalDays: total },
  })
}

describe('getBalance', () => {
  it('returns zero balance when no allocations exist', async () => {
    const b = await getBalance(userId, 2026)
    expect(b.year).toBe(2026)
    expect(b.buckets).toHaveLength(4)
    for (const bucket of b.buckets) {
      expect(bucket.allocated).toBe(0)
      expect(bucket.used).toBe(0)
      expect(bucket.remaining).toBe(0)
    }
  })

  it('computes used from APPROVED non-unpaid requests', async () => {
    await seedAllocation(2026, 'SICK', 10)
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-05-01'),
        endDate: new Date('2026-05-02'),
        totalDays: 2,
        reason: 'flu',
        status: 'APPROVED',
        isUnpaid: false,
      },
    })
    const sick = (await getBalance(userId, 2026)).buckets.find((b) => b.type === 'SICK')!
    expect(sick.allocated).toBe(10)
    expect(sick.used).toBe(2)
    expect(sick.remaining).toBe(8)
  })

  it('adds usedAdjustment on top of the computed sum', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'SICK', totalDays: 10, usedAdjustment: 4 },
    })
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-05-01'),
        endDate: new Date('2026-05-02'),
        totalDays: 2,
        reason: 'flu',
        status: 'APPROVED',
        isUnpaid: false,
      },
    })
    const sick = (await getBalance(userId, 2026)).buckets.find((b) => b.type === 'SICK')!
    expect(sick.used).toBe(6)
    expect(sick.remaining).toBe(4)
  })

  it('does not count unpaid requests', async () => {
    await seedAllocation(2026, 'SICK', 2)
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-05-01'),
        endDate: new Date('2026-05-05'),
        totalDays: 5,
        reason: 'flu',
        status: 'APPROVED',
        isUnpaid: true,
      },
    })
    const sick = (await getBalance(userId, 2026)).buckets.find((b) => b.type === 'SICK')!
    expect(sick.used).toBe(0)
    expect(sick.remaining).toBe(2)
  })
})

describe('applyLeave', () => {
  it('creates a PENDING request and marks unpaid when balance < days', async () => {
    await seedAllocation(2026, 'SICK', 1)
    const r = await applyLeave(userId, {
      type: 'SICK',
      kind: 'FULL_DAY',
      startDate: '2026-05-01',
      endDate: '2026-05-03',
      reason: 'flu',
    })
    expect(r.status).toBe('PENDING')
    expect(r.totalDays).toBe(3)
    expect(r.isUnpaid).toBe(true)
  })

  it('computes 0.5 days for HALF_DAY', async () => {
    await seedAllocation(2026, 'CASUAL', 5)
    const r = await applyLeave(userId, {
      type: 'CASUAL',
      kind: 'HALF_DAY',
      half: 'FIRST',
      startDate: '2026-05-04',
      endDate: '2026-05-04',
      reason: 'appointment',
    })
    expect(r.totalDays).toBe(0.5)
    expect(r.isUnpaid).toBe(false)
  })

  it('computes 0.25 days for SHORT', async () => {
    await seedAllocation(2026, 'CASUAL', 5)
    const r = await applyLeave(userId, {
      type: 'CASUAL',
      kind: 'SHORT',
      startDate: '2026-05-05',
      endDate: '2026-05-05',
      shortStart: '13:00',
      shortEnd: '15:00',
      reason: 'errand',
    })
    expect(r.totalDays).toBe(0.25)
  })

  it('rejects year-crossing range', async () => {
    await expect(
      applyLeave(userId, {
        type: 'ANNUAL',
        kind: 'FULL_DAY',
        startDate: '2026-12-30',
        endDate: '2027-01-02',
        reason: 'vacation',
      }),
    ).rejects.toThrow(/same year/i)
  })

  it('rejects overlapping APPROVED request', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'ANNUAL',
        kind: 'FULL_DAY',
        startDate: new Date('2026-05-10'),
        endDate: new Date('2026-05-12'),
        totalDays: 3,
        reason: 'vac',
        status: 'APPROVED',
      },
    })
    await expect(
      applyLeave(userId, {
        type: 'CASUAL',
        kind: 'FULL_DAY',
        startDate: '2026-05-11',
        endDate: '2026-05-13',
        reason: 'overlap',
      }),
    ).rejects.toThrow(/overlap/i)
  })

  it('HALF_DAY apply ignores user-supplied type and stores null', async () => {
    const r = await applyLeave(userId, {
      type: 'SICK',
      kind: 'HALF_DAY',
      half: 'FIRST',
      startDate: '2026-07-04',
      endDate: '2026-07-04',
      reason: 'appointment',
    })
    expect(r.kind).toBe('HALF_DAY')
    expect(r.type).toBeNull()
    expect(r.isUnpaid).toBe(false)
  })

  it('SHORT apply stores null type and is not deducted from any bucket', async () => {
    const r = await applyLeave(userId, {
      kind: 'SHORT',
      startDate: '2026-07-05',
      endDate: '2026-07-05',
      shortStart: '13:00',
      shortEnd: '14:00',
      reason: 'errand',
    })
    expect(r.kind).toBe('SHORT')
    expect(r.type).toBeNull()
    expect(r.totalDays).toBe(0.25)
  })

  it('after 3 approved SHORT leaves in a month, the next is auto-converted to HALF_DAY', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: null,
        kind: 'SHORT',
        startDate: new Date('2026-07-01'),
        endDate: new Date('2026-07-01'),
        shortStart: '10:00',
        shortEnd: '11:00',
        totalDays: 0.25,
        reason: 'a',
        status: 'APPROVED',
      },
    })
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: null,
        kind: 'SHORT',
        startDate: new Date('2026-07-02'),
        endDate: new Date('2026-07-02'),
        shortStart: '10:00',
        shortEnd: '11:00',
        totalDays: 0.25,
        reason: 'b',
        status: 'APPROVED',
      },
    })
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: null,
        kind: 'SHORT',
        startDate: new Date('2026-07-03'),
        endDate: new Date('2026-07-03'),
        shortStart: '10:00',
        shortEnd: '11:00',
        totalDays: 0.25,
        reason: 'b2',
        status: 'APPROVED',
      },
    })

    const r = await applyLeave(userId, {
      kind: 'SHORT',
      startDate: '2026-07-15',
      endDate: '2026-07-15',
      shortStart: '14:00',
      shortEnd: '15:00',
      reason: 'c',
    })
    expect(r.kind).toBe('HALF_DAY')
    expect(r.half).toBe('SECOND') // 14:00 is afternoon
    expect(r.totalDays).toBe(0.5)
    expect(r.type).toBeNull()
    expect(r.shortStart).toBeNull()
  })

  it('does not count the edited Short request against its own monthly limit', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        kind: 'SHORT',
        startDate: new Date('2026-08-01'),
        endDate: new Date('2026-08-01'),
        shortStart: '09:00',
        shortEnd: '10:00',
        totalDays: 0.25,
        reason: 'First',
        status: 'APPROVED',
      },
    })
    const edited = await prisma.leaveRequest.create({
      data: {
        userId,
        kind: 'SHORT',
        startDate: new Date('2026-08-02'),
        endDate: new Date('2026-08-02'),
        shortStart: '09:00',
        shortEnd: '10:00',
        totalDays: 0.25,
        reason: 'Second',
        status: 'APPROVED',
      },
    })

    const result = await normalizeShortPolicy(
      prisma,
      {
        userId,
        kind: 'SHORT',
        startDate: '2026-08-02',
        shortStart: '09:00',
        shortEnd: '10:00',
      },
      edited.id,
    )

    expect(result.kind).toBe('SHORT')
  })
})

describe('cancelMyRequest', () => {
  it('cancels a PENDING request owned by the user', async () => {
    const req = await applyLeave(userId, {
      type: 'CASUAL',
      kind: 'FULL_DAY',
      startDate: '2026-06-01',
      endDate: '2026-06-01',
      reason: 'x',
    })
    await cancelMyRequest(userId, req.id)
    const after = await prisma.leaveRequest.findUnique({ where: { id: req.id } })
    expect(after?.status).toBe('CANCELLED')
  })

  it('refuses to cancel an APPROVED request', async () => {
    const r = await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-06-02'),
        endDate: new Date('2026-06-02'),
        totalDays: 1,
        reason: 'x',
        status: 'APPROVED',
      },
    })
    await expect(cancelMyRequest(userId, r.id)).rejects.toThrow(/PENDING/)
  })

  it("refuses to cancel another user's request", async () => {
    const other = await prisma.user.create({
      data: {
        email: `other-${Date.now()}@test.local`,
        firstName: 'O',
        lastName: 'X',
        role: 'BUILDER',
        passwordHash: 'x',
      },
    })
    const r = await prisma.leaveRequest.create({
      data: {
        userId: other.id,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-06-03'),
        endDate: new Date('2026-06-03'),
        totalDays: 1,
        reason: 'x',
        status: 'PENDING',
      },
    })
    try {
      await expect(cancelMyRequest(userId, r.id)).rejects.toThrow(/not found/i)
    } finally {
      await prisma.leaveRequest.delete({ where: { id: r.id } })
      await prisma.user.delete({ where: { id: other.id } })
    }
  })
})

describe('listMyRequests', () => {
  it("returns only the requester's rows, newest first", async () => {
    await applyLeave(userId, {
      type: 'SICK',
      kind: 'FULL_DAY',
      startDate: '2026-05-01',
      endDate: '2026-05-01',
      reason: 'a',
    })
    await applyLeave(userId, {
      type: 'CASUAL',
      kind: 'FULL_DAY',
      startDate: '2026-05-02',
      endDate: '2026-05-02',
      reason: 'b',
    })
    const list = await listMyRequests(userId, {})
    expect(list).toHaveLength(2)
    expect(list[0].createdAt >= list[1].createdAt).toBe(true)
  })
})
