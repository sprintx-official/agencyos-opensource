import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { getBalance } from '../leaves.service'
import { createApprovedLeave, updateApprovedLeave } from '../leaves.admin-approved.service'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

let actorId: string
let userId: string

beforeAll(async () => {
  const suffix = Date.now()
  const [actor, user] = await Promise.all([
    prisma.user.create({
      data: {
        email: `approved-update-actor-${suffix}@test.local`,
        firstName: 'HR',
        lastName: 'Actor',
        role: 'HR',
        passwordHash: 'x',
      },
    }),
    prisma.user.create({
      data: {
        email: `approved-update-user-${suffix}@test.local`,
        firstName: 'Leave',
        lastName: 'User',
        role: 'BUILDER',
        passwordHash: 'x',
      },
    }),
  ])
  actorId = actor.id
  userId = user.id
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveAllocation.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.activityLog.deleteMany({
    where: { userId: requireId(actorId), entityId: requireId(userId) },
  })
})

afterAll(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveAllocation.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.activityLog.deleteMany({
    where: { userId: requireId(actorId), entityId: requireId(userId) },
  })
  await prisma.user.deleteMany({ where: { id: { in: requireIds(actorId, userId) } } })
  await prisma.$disconnect()
})

describe('updateApprovedLeave', () => {
  it('changes kind, dates, type, attendance, and balance deduction', async () => {
    await prisma.leaveAllocation.createMany({
      data: [
        { userId, year: 2026, type: 'SICK', totalDays: 10 },
        { userId, year: 2026, type: 'CASUAL', totalDays: 10 },
      ],
    })
    const created = await createApprovedLeave(actorId, {
      userId,
      type: 'SICK',
      kind: 'FULL_DAY',
      startDate: '2026-08-20',
      endDate: '2026-08-22',
      reason: 'Recovery',
    })

    const updated = await updateApprovedLeave(actorId, created.id, {
      userId,
      type: 'CASUAL',
      kind: 'HALF_DAY',
      half: 'SECOND',
      startDate: '2026-08-21',
      endDate: '2026-08-21',
      reason: 'Appointment',
    })

    expect(updated).toMatchObject({
      id: created.id,
      type: 'CASUAL',
      kind: 'HALF_DAY',
      half: 'SECOND',
      startDate: '2026-08-21',
      endDate: '2026-08-21',
      totalDays: 0.5,
      reason: 'Appointment',
    })
    const linked = await prisma.attendanceRecord.findMany({
      where: { leaveRequestId: created.id },
    })
    expect(linked).toHaveLength(1)
    expect(linked[0]).toMatchObject({ leaveReason: 'CASUAL', leaveNote: 'Appointment' })
    const balance = await getBalance(userId, 2026)
    expect(balance.buckets.find((bucket) => bucket.type === 'SICK')?.used).toBe(0)
    expect(balance.buckets.find((bucket) => bucket.type === 'CASUAL')?.used).toBe(0.5)
  })
})
