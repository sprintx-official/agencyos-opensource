import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { createAttendanceRecord } from '../attendance.hr.service'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

let userId: string
let hrId: string
let deletedUserId: string

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function tomorrow(): string {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function yesterday(): string {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isoAt(yyyyMmDd: string, hour: number, minute: number): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number)
  const dt = new Date(y, m - 1, d, hour, minute, 0, 0)
  return dt.toISOString()
}

beforeAll(async () => {
  const u = await prisma.user.create({
    data: {
      email: `hr-create-target-${Date.now()}@test.local`,
      firstName: 'Target',
      lastName: 'User',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = u.id

  const hr = await prisma.user.create({
    data: {
      email: `hr-create-actor-${Date.now()}@test.local`,
      firstName: 'HR',
      lastName: 'Actor',
      role: 'HR',
      passwordHash: 'x',
    },
  })
  hrId = hr.id

  const deleted = await prisma.user.create({
    data: {
      email: `hr-create-deleted-${Date.now()}@test.local`,
      firstName: 'Deleted',
      lastName: 'User',
      role: 'BUILDER',
      passwordHash: 'x',
      deletedAt: new Date(),
    },
  })
  deletedUserId = deleted.id
})

afterAll(async () => {
  await prisma.activityLog.deleteMany({ where: { userId: requireId(hrId) } })
  await prisma.attendanceRecord.deleteMany({
    where: { userId: { in: requireIds(userId, deletedUserId) } },
  })
  await prisma.user.deleteMany({
    where: { id: { in: requireIds(userId, hrId, deletedUserId) } },
  })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({
    where: { userId: { in: requireIds(userId, deletedUserId) } },
  })
  await prisma.activityLog.deleteMany({ where: { userId: requireId(hrId) } })
})

describe('createAttendanceRecord', () => {
  it('creates a CLOSED record with one segment when both times are given', async () => {
    const date = yesterday()
    const after = await createAttendanceRecord(hrId, {
      userId,
      date,
      checkedInAt: isoAt(date, 9, 0),
      checkedOutAt: isoAt(date, 17, 30),
      location: 'OFFICE',
    })
    expect(after.status).toBe('CLOSED')
    expect(after.checkedInAt).not.toBeNull()
    expect(after.checkedOutAt).not.toBeNull()
    expect(after.segments).toHaveLength(1)
    expect(after.segments[0].location).toBe('OFFICE')
    expect(after.segments[0].endedAt).not.toBeNull()
  })

  it('creates an OPEN record with one open segment when checkedOutAt is omitted', async () => {
    const date = yesterday()
    const after = await createAttendanceRecord(hrId, {
      userId,
      date,
      checkedInAt: isoAt(date, 9, 0),
      location: 'REMOTE',
    })
    expect(after.status).toBe('OPEN')
    expect(after.checkedOutAt).toBeNull()
    expect(after.segments).toHaveLength(1)
    expect(after.segments[0].endedAt).toBeNull()
    expect(after.segments[0].location).toBe('REMOTE')
  })

  it('writes a single CREATED ActivityLog row with attendance metadata', async () => {
    const date = yesterday()
    const after = await createAttendanceRecord(hrId, {
      userId,
      date,
      checkedInAt: isoAt(date, 9, 0),
      checkedOutAt: isoAt(date, 17, 0),
      location: 'OFFICE',
    })
    const logs = await prisma.activityLog.findMany({ where: { userId: hrId } })
    expect(logs).toHaveLength(1)
    expect(logs[0].action).toBe('CREATED')
    expect(logs[0].entityType).toBe('USER')
    expect(logs[0].entityId).toBe(userId)
    const meta = logs[0].metadata as Record<string, unknown>
    expect(meta.kind).toBe('attendance')
    expect(meta.recordId).toBe(after.id)
    expect(meta.created).toBe(true)
  })

  it('rejects a duplicate (user, date) with ALREADY_EXISTS', async () => {
    const date = yesterday()
    await createAttendanceRecord(hrId, {
      userId,
      date,
      checkedInAt: isoAt(date, 9, 0),
      checkedOutAt: isoAt(date, 17, 0),
      location: 'OFFICE',
    })
    await expect(
      createAttendanceRecord(hrId, {
        userId,
        date,
        checkedInAt: isoAt(date, 10, 0),
        location: 'OFFICE',
      }),
    ).rejects.toThrow(/ALREADY_EXISTS/)
  })

  it('rejects a future date with FUTURE_DATE', async () => {
    const date = tomorrow()
    await expect(
      createAttendanceRecord(hrId, {
        userId,
        date,
        checkedInAt: isoAt(date, 9, 0),
        location: 'OFFICE',
      }),
    ).rejects.toThrow(/FUTURE_DATE/)
  })

  it('rejects checkedOutAt <= checkedInAt with INVALID_TIME_RANGE', async () => {
    const date = yesterday()
    await expect(
      createAttendanceRecord(hrId, {
        userId,
        date,
        checkedInAt: isoAt(date, 17, 0),
        checkedOutAt: isoAt(date, 9, 0),
        location: 'OFFICE',
      }),
    ).rejects.toThrow(/INVALID_TIME_RANGE/)
  })

  it('rejects a soft-deleted target user with NOT_FOUND', async () => {
    const date = yesterday()
    await expect(
      createAttendanceRecord(hrId, {
        userId: deletedUserId,
        date,
        checkedInAt: isoAt(date, 9, 0),
        location: 'OFFICE',
      }),
    ).rejects.toThrow(/NOT_FOUND/)
  })

  it('rejects an unknown target user with NOT_FOUND', async () => {
    const date = yesterday()
    await expect(
      createAttendanceRecord(hrId, {
        userId: '00000000-0000-0000-0000-000000000000',
        date,
        checkedInAt: isoAt(date, 9, 0),
        location: 'OFFICE',
      }),
    ).rejects.toThrow(/NOT_FOUND/)
  })

  it('rolls back ActivityLog when the transaction aborts', async () => {
    const date = yesterday()
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date(
          Date.UTC(
            Number(date.slice(0, 4)),
            Number(date.slice(5, 7)) - 1,
            Number(date.slice(8, 10)),
          ),
        ),
        status: 'OPEN',
        checkedInAt: new Date(),
      },
    })
    await expect(
      createAttendanceRecord(hrId, {
        userId,
        date,
        checkedInAt: isoAt(date, 9, 0),
        checkedOutAt: isoAt(date, 17, 0),
        location: 'OFFICE',
      }),
    ).rejects.toThrow(/ALREADY_EXISTS/)
    const logs = await prisma.activityLog.findMany({ where: { userId: hrId } })
    expect(logs).toHaveLength(0)
  })

  it('accepts today as a valid date', async () => {
    const date = today()
    const after = await createAttendanceRecord(hrId, {
      userId,
      date,
      checkedInAt: isoAt(date, 9, 0),
      location: 'OFFICE',
    })
    expect(after.status).toBe('OPEN')
  })
})
