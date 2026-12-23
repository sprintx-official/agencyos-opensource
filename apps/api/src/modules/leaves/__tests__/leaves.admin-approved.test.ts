import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { adminApprovedLeaveSchema } from '@agencyos/validation'
import { prisma } from '../../../shared/lib/prisma'
import { getBalance } from '../leaves.service'
import { createApprovedLeave } from '../leaves.admin-approved.service'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

let actorId: string
let userId: string

beforeAll(async () => {
  const suffix = Date.now()
  const [actor, user] = await Promise.all([
    prisma.user.create({
      data: {
        email: `approved-actor-${suffix}@test.local`,
        firstName: 'HR',
        lastName: 'Actor',
        role: 'HR',
        passwordHash: 'x',
      },
    }),
    prisma.user.create({
      data: {
        email: `approved-user-${suffix}@test.local`,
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

describe('adminApprovedLeaveSchema', () => {
  it('requires a leave type for Short fallback conversion', () => {
    const result = adminApprovedLeaveSchema.safeParse({
      userId,
      kind: 'SHORT',
      startDate: '2026-08-04',
      endDate: '2026-08-04',
      shortStart: '09:00',
      shortEnd: '10:00',
      reason: 'Appointment',
    })

    expect(result.success).toBe(false)
  })

  it('accepts an immediately approved Half day payload', () => {
    const result = adminApprovedLeaveSchema.safeParse({
      userId,
      type: 'SICK',
      kind: 'HALF_DAY',
      half: 'FIRST',
      startDate: '2026-08-04',
      endDate: '2026-08-04',
      reason: 'Recovery',
    })

    expect(result.success).toBe(true)
  })
})

describe('createApprovedLeave', () => {
  it('auto-approves Full day, links each date, and deducts its balance', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'SICK', totalDays: 10 },
    })

    const row = await createApprovedLeave(actorId, {
      userId,
      type: 'SICK',
      kind: 'FULL_DAY',
      startDate: '2026-08-04',
      endDate: '2026-08-06',
      reason: 'Recovery',
    })

    expect(row).toMatchObject({
      status: 'APPROVED',
      type: 'SICK',
      kind: 'FULL_DAY',
      totalDays: 3,
      approverId: actorId,
    })
    expect(await prisma.attendanceRecord.count({ where: { leaveRequestId: row.id } })).toBe(3)
    const sick = (await getBalance(userId, 2026)).buckets.find((bucket) => bucket.type === 'SICK')
    expect(sick?.used).toBe(3)
    const log = await prisma.activityLog.findFirst({
      where: { userId: actorId, entityId: userId, action: 'CREATED' },
    })
    expect(log?.description).toBe('Approved employee leave')
  })

  it('auto-approves Half day with its selected half and 0.5 deduction', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'CASUAL', totalDays: 5 },
    })

    const row = await createApprovedLeave(actorId, {
      userId,
      type: 'CASUAL',
      kind: 'HALF_DAY',
      half: 'SECOND',
      startDate: '2026-08-07',
      endDate: '2026-08-07',
      reason: 'Appointment',
    })

    expect(row).toMatchObject({
      status: 'APPROVED',
      type: 'CASUAL',
      kind: 'HALF_DAY',
      half: 'SECOND',
      totalDays: 0.5,
    })
    expect(await prisma.attendanceRecord.count({ where: { leaveRequestId: row.id } })).toBe(1)
    const casual = (await getBalance(userId, 2026)).buckets.find(
      (bucket) => bucket.type === 'CASUAL',
    )
    expect(casual?.used).toBe(0.5)
  })

  it('keeps the first two monthly Short leaves free', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'CASUAL', totalDays: 5 },
    })

    for (const day of ['07', '08', '09']) {
      const row = await createApprovedLeave(actorId, {
        userId,
        type: 'CASUAL',
        kind: 'SHORT',
        startDate: `2026-08-${day}`,
        endDate: `2026-08-${day}`,
        shortStart: '09:00',
        shortEnd: '10:00',
        reason: 'Errand',
      })
      expect(row).toMatchObject({ kind: 'SHORT', type: null, totalDays: 0.25 })
      expect(await prisma.attendanceRecord.count({ where: { leaveRequestId: row.id } })).toBe(0)
    }
    const casual = (await getBalance(userId, 2026)).buckets.find(
      (bucket) => bucket.type === 'CASUAL',
    )
    expect(casual?.used).toBe(0)
  })

  it('converts the fourth monthly Short to Half day and deducts 0.5', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'CASUAL', totalDays: 5 },
    })
    for (const day of ['07', '08', '09']) {
      await createApprovedLeave(actorId, {
        userId,
        type: 'CASUAL',
        kind: 'SHORT',
        startDate: `2026-08-${day}`,
        endDate: `2026-08-${day}`,
        shortStart: '09:00',
        shortEnd: '10:00',
        reason: 'Errand',
      })
    }

    const row = await createApprovedLeave(actorId, {
      userId,
      type: 'CASUAL',
      kind: 'SHORT',
      startDate: '2026-08-10',
      endDate: '2026-08-10',
      shortStart: '13:00',
      shortEnd: '14:00',
      reason: 'Appointment',
    })

    expect(row).toMatchObject({
      kind: 'HALF_DAY',
      half: 'SECOND',
      type: 'CASUAL',
      totalDays: 0.5,
      shortStart: null,
      shortEnd: null,
    })
    expect(await prisma.attendanceRecord.count({ where: { leaveRequestId: row.id } })).toBe(1)
    const casual = (await getBalance(userId, 2026)).buckets.find(
      (bucket) => bucket.type === 'CASUAL',
    )
    expect(casual?.used).toBe(0.5)
  })

  it('links a compatible legacy ON_LEAVE attendance record', async () => {
    const legacy = await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-08-12'),
        status: 'ON_LEAVE',
        leaveReason: 'SICK',
        leaveNote: 'Legacy note',
      },
    })

    const row = await createApprovedLeave(actorId, {
      userId,
      type: 'ANNUAL',
      kind: 'FULL_DAY',
      startDate: '2026-08-12',
      endDate: '2026-08-12',
      reason: 'Updated reason',
    })

    const linked = await prisma.attendanceRecord.findUnique({ where: { id: legacy.id } })
    expect(linked).toMatchObject({
      leaveRequestId: row.id,
      leaveReason: 'ANNUAL',
      leaveNote: 'Updated reason',
    })
  })

  it('rejects overlap with another approved request', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'ANNUAL',
        kind: 'FULL_DAY',
        startDate: new Date('2026-08-14'),
        endDate: new Date('2026-08-16'),
        totalDays: 3,
        reason: 'Existing',
        status: 'APPROVED',
      },
    })

    await expect(
      createApprovedLeave(actorId, {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: '2026-08-15',
        endDate: '2026-08-17',
        reason: 'Overlapping',
      }),
    ).rejects.toMatchObject({ code: 'OVERLAP' })
  })

  it('rejects an active check-in on an affected date', async () => {
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-08-18'),
        status: 'OPEN',
        checkedInAt: new Date('2026-08-18T09:00:00Z'),
      },
    })

    await expect(
      createApprovedLeave(actorId, {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: '2026-08-18',
        endDate: '2026-08-18',
        reason: 'Recovery',
      }),
    ).rejects.toMatchObject({ code: 'ACTIVE_CHECK_IN' })
  })

  it('allows half-day leave on a date with an OPEN check-in', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'SICK', totalDays: 10 },
    })
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-08-19'),
        status: 'OPEN',
        checkedInAt: new Date('2026-08-19T09:00:00Z'),
      },
    })

    const row = await createApprovedLeave(actorId, {
      userId,
      type: 'SICK',
      kind: 'HALF_DAY',
      half: 'SECOND',
      startDate: '2026-08-19',
      endDate: '2026-08-19',
      reason: 'Afternoon off',
    })

    expect(row.status).toBe('APPROVED')
    const linked = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-08-19') } },
    })
    expect(linked?.leaveRequestId).toBe(row.id)
    expect(linked?.leaveReason).toBe('SICK')
    expect(linked?.status).toBe('OPEN')
  })

  it('allows half-day leave on a date with a closed record that has work', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'CASUAL', totalDays: 5 },
    })
    const rec = await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-08-25'),
        status: 'CLOSED',
        checkedInAt: new Date('2026-08-25T09:00:00Z'),
        checkedOutAt: new Date('2026-08-25T13:00:00Z'),
      },
    })
    await prisma.attendanceSegment.create({
      data: {
        recordId: rec.id,
        location: 'OFFICE',
        startedAt: new Date('2026-08-25T09:00:00Z'),
        endedAt: new Date('2026-08-25T13:00:00Z'),
      },
    })

    const row = await createApprovedLeave(actorId, {
      userId,
      type: 'CASUAL',
      kind: 'HALF_DAY',
      half: 'SECOND',
      startDate: '2026-08-25',
      endDate: '2026-08-25',
      reason: 'Afternoon off',
    })

    expect(row.status).toBe('APPROVED')
    const linked = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-08-25') } },
      include: { segments: true },
    })
    expect(linked?.leaveRequestId).toBe(row.id)
    expect(linked?.leaveReason).toBe('CASUAL')
    expect(linked?.status).toBe('CLOSED')
    expect(linked?.segments).toHaveLength(1)
  })

  it('still rejects full-day leave on a date with closed work record', async () => {
    const rec = await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-08-26'),
        status: 'CLOSED',
        checkedInAt: new Date('2026-08-26T09:00:00Z'),
        checkedOutAt: new Date('2026-08-26T17:00:00Z'),
      },
    })
    await prisma.attendanceSegment.create({
      data: {
        recordId: rec.id,
        location: 'OFFICE',
        startedAt: new Date('2026-08-26T09:00:00Z'),
        endedAt: new Date('2026-08-26T17:00:00Z'),
      },
    })

    await expect(
      createApprovedLeave(actorId, {
        userId,
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: '2026-08-26',
        endDate: '2026-08-26',
        reason: 'Sick',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LOGGED' })
  })
})
