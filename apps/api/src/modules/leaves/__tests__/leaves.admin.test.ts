import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { listAllRequests, listAllocations, upsertAllocation } from '../leaves.admin.service'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

let userId: string

beforeAll(async () => {
  const u = await prisma.user.create({
    data: {
      email: `admsvc-${Date.now()}@test.local`,
      firstName: 'A',
      lastName: 'Adm',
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
  await prisma.leaveAllocation.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
})

describe('upsertAllocation', () => {
  it('creates an allocation when none exists', async () => {
    const a = await upsertAllocation({
      userId,
      year: 2026,
      type: 'SICK',
      totalDays: 10,
      note: null,
    })
    expect(a.totalDays).toBe(10)
    expect(a.used).toBe(0)
    expect(a.remaining).toBe(10)
  })

  it('updates an existing allocation (same user+year+type)', async () => {
    await upsertAllocation({ userId, year: 2026, type: 'SICK', totalDays: 10, note: null })
    const a = await upsertAllocation({
      userId,
      year: 2026,
      type: 'SICK',
      totalDays: 12,
      note: 'carry-forward',
    })
    expect(a.totalDays).toBe(12)
    expect(a.note).toBe('carry-forward')
  })

  it('sets used to the typed value and drives remaining', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-03'),
        totalDays: 3,
        reason: 'x',
        status: 'APPROVED',
      },
    })
    const a = await upsertAllocation({
      userId,
      year: 2026,
      type: 'SICK',
      totalDays: 10,
      used: 8,
      note: null,
    })
    expect(a.used).toBe(8)
    expect(a.remaining).toBe(2)
  })

  it('keeps the manual adjustment additive as more leaves get approved', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-03'),
        totalDays: 3,
        reason: 'x',
        status: 'APPROVED',
      },
    })
    await upsertAllocation({ userId, year: 2026, type: 'SICK', totalDays: 10, used: 8, note: null })
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-06-01'),
        endDate: new Date('2026-06-02'),
        totalDays: 2,
        reason: 'y',
        status: 'APPROVED',
      },
    })
    const sick = (await listAllocations(userId, 2026)).find((r) => r.type === 'SICK')!
    expect(sick.used).toBe(10)
    expect(sick.remaining).toBe(0)
  })

  it('preserves the existing adjustment when used is omitted on update', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-03'),
        totalDays: 3,
        reason: 'x',
        status: 'APPROVED',
      },
    })
    await upsertAllocation({ userId, year: 2026, type: 'SICK', totalDays: 10, used: 8, note: null })
    const a = await upsertAllocation({
      userId,
      year: 2026,
      type: 'SICK',
      totalDays: 12,
      note: null,
    })
    expect(a.totalDays).toBe(12)
    expect(a.used).toBe(8)
    expect(a.remaining).toBe(4)
  })

  it('clamps used at 0 when a negative adjustment outweighs computed', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'SICK', totalDays: 10, usedAdjustment: -2 },
    })
    const sick = (await listAllocations(userId, 2026)).find((r) => r.type === 'SICK')!
    expect(sick.used).toBe(0)
    expect(sick.remaining).toBe(10)
  })

  it('uses the raw computed sum when used is not provided', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-03'),
        totalDays: 3,
        reason: 'x',
        status: 'APPROVED',
      },
    })
    const a = await upsertAllocation({
      userId,
      year: 2026,
      type: 'SICK',
      totalDays: 10,
      used: null,
      note: null,
    })
    expect(a.used).toBe(3)
    expect(a.remaining).toBe(7)
  })
})

describe('listAllocations', () => {
  it('returns all four type rows for a year, with computed used + remaining', async () => {
    await upsertAllocation({ userId, year: 2026, type: 'SICK', totalDays: 10, note: null })
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-03'),
        totalDays: 3,
        reason: 'x',
        status: 'APPROVED',
      },
    })
    const rows = await listAllocations(userId, 2026)
    expect(rows).toHaveLength(4)
    const sick = rows.find((r) => r.type === 'SICK')!
    expect(sick.totalDays).toBe(10)
    expect(sick.used).toBe(3)
    expect(sick.remaining).toBe(7)
    const casual = rows.find((r) => r.type === 'CASUAL')!
    expect(casual.totalDays).toBe(0)
  })
})

describe('listAllRequests', () => {
  it('returns requests filtered by status', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-05-01'),
        endDate: new Date('2026-05-01'),
        totalDays: 1,
        reason: 'a',
        status: 'PENDING',
      },
    })
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'CASUAL',
        kind: 'FULL_DAY',
        startDate: new Date('2026-05-02'),
        endDate: new Date('2026-05-02'),
        totalDays: 1,
        reason: 'b',
        status: 'APPROVED',
      },
    })
    const pending = await listAllRequests({ status: 'PENDING' })
    expect(pending.every((r) => r.status === 'PENDING')).toBe(true)
    expect(pending.some((r) => r.userId === userId)).toBe(true)
  })

  it('filters by userId + type + date range', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-05-01'),
        endDate: new Date('2026-05-01'),
        totalDays: 1,
        reason: 'a',
        status: 'APPROVED',
      },
    })
    const rows = await listAllRequests({
      userId,
      type: 'SICK',
      from: '2026-04-01',
      to: '2026-05-31',
    })
    expect(rows.every((r) => r.userId === userId && r.type === 'SICK')).toBe(true)
  })

  it('finds a multi-day request that overlaps one selected date', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: new Date('2026-08-01'),
        endDate: new Date('2026-08-05'),
        totalDays: 5,
        reason: 'Recovery',
        status: 'APPROVED',
      },
    })

    const rows = await listAllRequests({
      userId,
      status: 'APPROVED',
      from: '2026-08-04',
      to: '2026-08-04',
    })

    expect(rows).toHaveLength(1)
    expect(rows[0]?.startDate).toBe('2026-08-01')
  })
})
