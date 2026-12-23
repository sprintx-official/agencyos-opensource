import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { applyLeave } from '../leaves.service'
import { createApprovedLeave } from '../leaves.admin-approved.service'
import type { LeaveStatus } from '@prisma/client'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

let userId: string
let actorId: string

beforeAll(async () => {
  const u = await prisma.user.create({
    data: {
      email: `lv-ovl-${Date.now()}@test.local`,
      firstName: 'Lv',
      lastName: 'Ovl',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = u.id
  const a = await prisma.user.create({
    data: {
      email: `lv-ovl-hr-${Date.now()}@test.local`,
      firstName: 'Lv',
      lastName: 'Hr',
      role: 'HR',
      passwordHash: 'x',
    },
  })
  actorId = a.id
})

afterAll(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.activityLog.deleteMany({ where: { userId: requireId(actorId) } })
  await prisma.user.deleteMany({ where: { id: { in: requireIds(userId, actorId) } } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
})

async function seedRequest(status: LeaveStatus, startStr: string, endStr: string) {
  return prisma.leaveRequest.create({
    data: {
      userId,
      type: 'ANNUAL',
      kind: 'FULL_DAY',
      startDate: new Date(startStr),
      endDate: new Date(endStr),
      totalDays: 1,
      reason: 'seed',
      status,
    },
  })
}

function apply(startDate: string, endDate: string) {
  return applyLeave(userId, {
    type: 'CASUAL',
    kind: 'FULL_DAY',
    startDate,
    endDate,
    reason: 'second request',
  })
}

describe('applyLeave duplicate-day guard', () => {
  it('rejects a second request for a day that already has a PENDING request', async () => {
    await seedRequest('PENDING', '2026-05-10', '2026-05-10')
    await expect(apply('2026-05-10', '2026-05-10')).rejects.toThrow(/pending leave request/i)
  })

  it('rejects a range that partially overlaps a PENDING request', async () => {
    await seedRequest('PENDING', '2026-05-10', '2026-05-12')
    await expect(apply('2026-05-12', '2026-05-14')).rejects.toThrow(/pending leave request/i)
  })

  it('leaves only one request on the day when applied to twice', async () => {
    await apply('2026-05-10', '2026-05-10')
    await expect(apply('2026-05-10', '2026-05-10')).rejects.toThrow(/overlap|pending/i)
    const rows = await prisma.leaveRequest.findMany({
      where: { userId, startDate: new Date('2026-05-10') },
    })
    expect(rows).toHaveLength(1)
  })

  it('allows re-applying for a day whose earlier request was REJECTED', async () => {
    await seedRequest('REJECTED', '2026-05-10', '2026-05-10')
    const created = await apply('2026-05-10', '2026-05-10')
    expect(created.status).toBe('PENDING')
  })

  it('allows re-applying for a day whose earlier request was CANCELLED', async () => {
    await seedRequest('CANCELLED', '2026-05-10', '2026-05-10')
    const created = await apply('2026-05-10', '2026-05-10')
    expect(created.status).toBe('PENDING')
  })

  it('still allows a non-overlapping day', async () => {
    await seedRequest('PENDING', '2026-05-10', '2026-05-10')
    const created = await apply('2026-05-11', '2026-05-11')
    expect(created.status).toBe('PENDING')
  })
})

describe('createApprovedLeave duplicate-day guard', () => {
  it('refuses when the employee has a PENDING request for those dates', async () => {
    await seedRequest('PENDING', '2026-05-10', '2026-05-10')
    await expect(
      createApprovedLeave(actorId, {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: '2026-05-10',
        endDate: '2026-05-10',
        reason: 'admin entered',
      }),
    ).rejects.toMatchObject({ code: 'OVERLAP' })
  })

  it('names the pending request in the error so HR knows to decide it', async () => {
    await seedRequest('PENDING', '2026-05-10', '2026-05-10')
    await expect(
      createApprovedLeave(actorId, {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: '2026-05-10',
        endDate: '2026-05-10',
        reason: 'admin entered',
      }),
    ).rejects.toThrow(/pending request .* approve or reject/i)
  })

  it('still allows a day with only a REJECTED request', async () => {
    await seedRequest('REJECTED', '2026-05-10', '2026-05-10')
    const row = await createApprovedLeave(actorId, {
      userId,
      type: 'SICK',
      kind: 'FULL_DAY',
      startDate: '2026-05-10',
      endDate: '2026-05-10',
      reason: 'admin entered',
    })
    expect(row.status).toBe('APPROVED')
  })
})
