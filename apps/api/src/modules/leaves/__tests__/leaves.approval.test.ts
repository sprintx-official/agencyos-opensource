import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { approveRequest, rejectRequest, revokeApproved } from '../leaves.approval.service'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

let userId: string
let approverId: string
let randomBuilderId: string

async function mkUser(tag: string, lastName: string, role: 'BUILDER' | 'HR'): Promise<string> {
  const u = await prisma.user.create({
    data: {
      email: `ap-${tag}-${Date.now()}@test.local`,
      firstName: 'Ap',
      lastName,
      role,
      passwordHash: 'x',
    },
  })
  return u.id
}

beforeAll(async () => {
  userId = await mkUser('u', 'User', 'BUILDER')
  approverId = await mkUser('a', 'Approver', 'HR')
  randomBuilderId = await mkUser('rb', 'Builder', 'BUILDER')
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

describe('approveRequest', () => {
  it('marks the request APPROVED and records approver + decidedAt', async () => {
    const req = await seedPending('SICK', 'FULL_DAY', '2026-05-04', '2026-05-04')
    const after = await approveRequest(approverId, req.id)
    expect(after.status).toBe('APPROVED')
    expect(after.approverId).toBe(approverId)
    expect(after.decidedAt).not.toBeNull()
  })

  it('creates an ON_LEAVE attendance record for each date (FULL_DAY, multi-day)', async () => {
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-04', '2026-05-06')
    await approveRequest(approverId, req.id)
    const records = await prisma.attendanceRecord.findMany({
      where: {
        userId,
        date: {
          gte: new Date('2026-05-04'),
          lte: new Date('2026-05-06'),
        },
      },
      orderBy: { date: 'asc' },
    })
    expect(records).toHaveLength(3)
    expect(
      records.every((r: Prisma.AttendanceRecordGetPayload<object>) => r.status === 'ON_LEAVE'),
    ).toBe(true)
    expect(
      records.every((r: Prisma.AttendanceRecordGetPayload<object>) => r.leaveReason === 'ANNUAL'),
    ).toBe(true)
  })

  it('creates a single ON_LEAVE record for HALF_DAY', async () => {
    const req = await seedPending('SICK', 'HALF_DAY', '2026-05-04', '2026-05-04', { half: 'FIRST' })
    await approveRequest(approverId, req.id)
    const records = await prisma.attendanceRecord.findMany({ where: { userId } })
    expect(records).toHaveLength(1)
    expect(records[0].status).toBe('ON_LEAVE')
  })

  it('does NOT create an ON_LEAVE record for SHORT', async () => {
    const req = await seedPending('CASUAL', 'SHORT', '2026-05-04', '2026-05-04', {
      shortStart: '13:00',
      shortEnd: '15:00',
    })
    await approveRequest(approverId, req.id)
    const records = await prisma.attendanceRecord.findMany({ where: { userId } })
    expect(records).toHaveLength(0)
  })

  it('links a SHORT leave to the day the employee worked', async () => {
    const worked = await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-05-04'),
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-04T09:00:00Z'),
        checkedOutAt: new Date('2026-05-04T17:00:00Z'),
      },
    })
    const req = await seedPending('CASUAL', 'SHORT', '2026-05-04', '2026-05-04', {
      shortStart: '13:00',
      shortEnd: '15:00',
    })
    await approveRequest(approverId, req.id)
    const rec = await prisma.attendanceRecord.findUnique({ where: { id: worked.id } })
    expect(rec?.leaveRequestId).toBe(req.id)
    expect(rec?.status).toBe('CLOSED')
  })

  it('preserves an existing non-leave AttendanceRecord but links it to the request', async () => {
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-05-04'),
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-04T09:00:00Z'),
        checkedOutAt: new Date('2026-05-04T17:00:00Z'),
      },
    })
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-04', '2026-05-04')
    await approveRequest(approverId, req.id)
    const rec = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
    })
    expect(rec?.status).toBe('CLOSED')
    expect(rec?.leaveRequestId).toBe(req.id)
  })

  it('links a HALF_DAY to the record the employee created by checking in', async () => {
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-05-04'),
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-04T13:00:00Z'),
        checkedOutAt: new Date('2026-05-04T17:00:00Z'),
      },
    })
    const req = await seedPending('ANNUAL', 'HALF_DAY', '2026-05-04', '2026-05-04', {
      half: 'FIRST',
    })
    await approveRequest(approverId, req.id)
    const rec = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
    })
    expect(rec?.leaveRequestId).toBe(req.id)
    expect(rec?.status).toBe('CLOSED')
  })

  it('refuses to approve an already-decided request', async () => {
    const req = await seedPending('SICK', 'FULL_DAY', '2026-05-04', '2026-05-04')
    await approveRequest(approverId, req.id)
    await expect(approveRequest(approverId, req.id)).rejects.toThrow(/PENDING/)
  })
})

describe('rejectRequest', () => {
  it('marks REJECTED and stores decisionNote', async () => {
    const req = await seedPending('SICK', 'FULL_DAY', '2026-05-04', '2026-05-04')
    const after = await rejectRequest(approverId, req.id, 'denied for capacity')
    expect(after.status).toBe('REJECTED')
    expect(after.decisionNote).toBe('denied for capacity')
  })

  it('does not create any attendance records', async () => {
    const req = await seedPending('SICK', 'FULL_DAY', '2026-05-04', '2026-05-05')
    await rejectRequest(approverId, req.id, 'no')
    const records = await prisma.attendanceRecord.findMany({ where: { userId } })
    expect(records).toHaveLength(0)
  })
})

describe('revokeApproved', () => {
  it('reverts an APPROVED request to PENDING and deletes its auto-created leave records', async () => {
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-04', '2026-05-05')
    await approveRequest(approverId, req.id)
    await revokeApproved(approverId, req.id)
    const after = await prisma.leaveRequest.findUnique({ where: { id: req.id } })
    expect(after?.status).toBe('PENDING')
    const records = await prisma.attendanceRecord.findMany({ where: { userId } })
    expect(records).toHaveLength(0)
  })

  it('unlinks rather than deletes a worked record when revoking a half day', async () => {
    const worked = await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-05-04'),
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-04T13:00:00Z'),
        checkedOutAt: new Date('2026-05-04T17:00:00Z'),
      },
    })
    const req = await seedPending('ANNUAL', 'HALF_DAY', '2026-05-04', '2026-05-04', {
      half: 'FIRST',
    })
    await approveRequest(approverId, req.id)
    await revokeApproved(approverId, req.id)
    const rec = await prisma.attendanceRecord.findUnique({ where: { id: worked.id } })
    expect(rec?.leaveRequestId).toBeNull()
    expect(rec?.status).toBe('CLOSED')
  })

  it('revokes a FULL_DAY leave when the employee worked that day, keeping the work', async () => {
    const req = await seedPending('ANNUAL', 'FULL_DAY', '2026-05-04', '2026-05-04')
    await approveRequest(approverId, req.id)
    // simulate that someone already converted that day to a working day
    await prisma.attendanceRecord.update({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
      data: {
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-04T09:00:00Z'),
        checkedOutAt: new Date('2026-05-04T17:00:00Z'),
        leaveReason: null,
      },
    })

    await revokeApproved(approverId, req.id)

    const after = await prisma.leaveRequest.findUnique({ where: { id: req.id } })
    expect(after?.status).toBe('PENDING')
    const rec = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
    })
    expect(rec?.status).toBe('CLOSED')
    expect(rec?.checkedInAt).toEqual(new Date('2026-05-04T09:00:00Z'))
    expect(rec?.leaveRequestId).toBeNull()
  })

  it('allows revoke of HALF_DAY leave when attendance has work (clears leave fields)', async () => {
    const req = await seedPending('CASUAL', 'HALF_DAY', '2026-05-04', '2026-05-04', {
      half: 'SECOND',
    })
    await approveRequest(approverId, req.id, 'CASUAL')
    await prisma.attendanceRecord.update({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
      data: {
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-04T09:00:00Z'),
        checkedOutAt: new Date('2026-05-04T13:00:00Z'),
      },
    })

    await revokeApproved(approverId, req.id)
    const rec = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
    })
    expect(rec?.leaveRequestId).toBeNull()
    expect(rec?.leaveReason).toBeNull()
    expect(rec?.status).toBe('CLOSED')
  })

  it('links leave to existing attendance when approving HALF_DAY', async () => {
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date('2026-05-10'),
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-10T09:00:00Z'),
        checkedOutAt: new Date('2026-05-10T13:00:00Z'),
      },
    })
    const req = await seedPending('SICK', 'HALF_DAY', '2026-05-10', '2026-05-10', {
      half: 'SECOND',
    })

    await approveRequest(approverId, req.id, 'SICK')
    const rec = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-05-10') } },
    })
    expect(rec?.leaveRequestId).toBe(req.id)
    expect(rec?.leaveReason).toBe('SICK')
    expect(rec?.status).toBe('CLOSED')
  })
})

describe('authorization', () => {
  it('refuses approve when caller is not HR/OWNER and not the team lead', async () => {
    const req = await seedPending('SICK', 'FULL_DAY', '2026-05-04', '2026-05-04')
    await expect(approveRequest(randomBuilderId, req.id)).rejects.toThrow(/cannot decide/i)
  })

  it('refuses reject when caller is not HR/OWNER and not the team lead', async () => {
    const req = await seedPending('SICK', 'FULL_DAY', '2026-05-04', '2026-05-04')
    await expect(rejectRequest(randomBuilderId, req.id, 'no')).rejects.toThrow(/cannot decide/i)
  })

  it('refuses final approval from a team lead, whose leave authority now comes from Reports to', async () => {
    await prisma.user.update({ where: { id: userId }, data: { teamLeadId: randomBuilderId } })
    try {
      const req = await seedPending('SICK', 'FULL_DAY', '2026-05-04', '2026-05-04')
      await expect(approveRequest(randomBuilderId, req.id)).rejects.toThrow(/cannot decide/i)
    } finally {
      await prisma.user.update({ where: { id: userId }, data: { teamLeadId: null } })
    }
  })
})

describe('null-type approval', () => {
  it('refuses to approve a HALF_DAY without a decision type', async () => {
    const req = await prisma.leaveRequest.create({
      data: {
        userId,
        type: null,
        kind: 'HALF_DAY',
        half: 'FIRST',
        startDate: new Date('2026-05-04'),
        endDate: new Date('2026-05-04'),
        totalDays: 0.5,
        reason: 'test',
        status: 'PENDING',
      },
    })
    await expect(approveRequest(approverId, req.id)).rejects.toThrow(/leave type/i)
  })

  it('approves a HALF_DAY when approver passes the decision type', async () => {
    const req = await prisma.leaveRequest.create({
      data: {
        userId,
        type: null,
        kind: 'HALF_DAY',
        half: 'FIRST',
        startDate: new Date('2026-05-04'),
        endDate: new Date('2026-05-04'),
        totalDays: 0.5,
        reason: 'test',
        status: 'PENDING',
      },
    })
    const after = await approveRequest(approverId, req.id, 'CASUAL')
    expect(after.type).toBe('CASUAL')
    expect(after.status).toBe('APPROVED')
    const rec = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId, date: new Date('2026-05-04') } },
    })
    expect(rec?.leaveReason).toBe('CASUAL')
  })

  it('approves a SHORT without a decision type (no deduction needed)', async () => {
    const req = await prisma.leaveRequest.create({
      data: {
        userId,
        type: null,
        kind: 'SHORT',
        startDate: new Date('2026-05-04'),
        endDate: new Date('2026-05-04'),
        shortStart: '13:00',
        shortEnd: '14:00',
        totalDays: 0.25,
        reason: 'test',
        status: 'PENDING',
      },
    })
    const after = await approveRequest(approverId, req.id)
    expect(after.type).toBeNull()
    expect(after.status).toBe('APPROVED')
  })
})
