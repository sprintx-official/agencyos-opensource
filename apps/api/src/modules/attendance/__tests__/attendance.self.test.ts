import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { getMyMonth, getMyWeek } from '../attendance.self.service'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

let userId: string

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      email: `me-month-${Date.now()}@test.local`,
      firstName: 'Me',
      lastName: 'Month',
      role: 'BUILDER',
      passwordHash: 'x',
      status: 'ACTIVE',
    },
  })
  userId = user.id
})

afterAll(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
})

function dateInMonth(month: string, day: number): Date {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day))
}

describe('getMyMonth', () => {
  it('returns empty records and zero stats when no records exist', async () => {
    const month = '2026-05'
    const out = await getMyMonth(userId, month)
    expect(out.month).toBe(month)
    expect(out.records).toEqual([])
    expect(out.stats.onTime).toBe(0)
    expect(out.stats.late).toBe(0)
    expect(out.stats.noShow).toBe(0)
    expect(out.stats.leaves.total).toBe(0)
    expect(out.stats.workingDays).toBeGreaterThan(0)
  })

  it('counts CLOSED + not-late as onTime and CLOSED + late as late', async () => {
    const month = '2026-05'
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: dateInMonth(month, 4),
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-04T09:00:00Z'),
        checkedOutAt: new Date('2026-05-04T17:00:00Z'),
        isLate: false,
        lateMinutes: 0,
      },
    })
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: dateInMonth(month, 5),
        status: 'CLOSED',
        checkedInAt: new Date('2026-05-05T09:35:00Z'),
        checkedOutAt: new Date('2026-05-05T17:30:00Z'),
        isLate: true,
        lateMinutes: 15,
      },
    })
    const out = await getMyMonth(userId, month)
    expect(out.records).toHaveLength(2)
    expect(out.stats.onTime).toBe(1)
    expect(out.stats.late).toBe(1)
  })

  it('counts MISSED_CHECKOUT in onTime/late by isLate flag', async () => {
    const month = '2026-05'
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: dateInMonth(month, 11),
        status: 'MISSED_CHECKOUT',
        checkedInAt: new Date('2026-05-11T09:00:00Z'),
        isLate: false,
        lateMinutes: 0,
      },
    })
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: dateInMonth(month, 12),
        status: 'MISSED_CHECKOUT',
        checkedInAt: new Date('2026-05-12T09:30:00Z'),
        isLate: true,
        lateMinutes: 10,
      },
    })
    const out = await getMyMonth(userId, month)
    expect(out.stats.onTime).toBe(1)
    expect(out.stats.late).toBe(1)
    expect(out.stats.noShow).toBe(0)
  })

  it('counts NO_SHOW separately and ON_LEAVE by leaveReason', async () => {
    const month = '2026-05'
    await prisma.attendanceRecord.create({
      data: { userId, date: dateInMonth(month, 6), status: 'NO_SHOW' },
    })
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: dateInMonth(month, 7),
        status: 'ON_LEAVE',
        leaveReason: 'SICK',
      },
    })
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: dateInMonth(month, 8),
        status: 'ON_LEAVE',
        leaveReason: 'CASUAL',
      },
    })
    const out = await getMyMonth(userId, month)
    expect(out.stats.noShow).toBe(1)
    expect(out.stats.leaves.sick).toBe(1)
    expect(out.stats.leaves.casual).toBe(1)
    expect(out.stats.leaves.annual).toBe(0)
    expect(out.stats.leaves.other).toBe(0)
    expect(out.stats.leaves.total).toBe(2)
  })

  it('returns records newest first', async () => {
    const month = '2026-05'
    await prisma.attendanceRecord.create({
      data: { userId, date: dateInMonth(month, 3), status: 'CLOSED' },
    })
    await prisma.attendanceRecord.create({
      data: { userId, date: dateInMonth(month, 20), status: 'CLOSED' },
    })
    const out = await getMyMonth(userId, month)
    expect(out.records).toHaveLength(2)
    expect(out.records[0].date).toBe('2026-05-20')
    expect(out.records[1].date).toBe('2026-05-03')
  })

  it("does not return another user's records", async () => {
    const other = await prisma.user.create({
      data: {
        email: `other-${Date.now()}@test.local`,
        firstName: 'O',
        lastName: 'X',
        role: 'BUILDER',
        passwordHash: 'x',
      },
    })
    try {
      await prisma.attendanceRecord.create({
        data: { userId: other.id, date: dateInMonth('2026-05', 4), status: 'CLOSED' },
      })
      const out = await getMyMonth(userId, '2026-05')
      expect(out.records).toEqual([])
    } finally {
      await prisma.attendanceRecord.deleteMany({ where: { userId: other.id } })
      await prisma.user.delete({ where: { id: other.id } })
    }
  })
})

describe('getMyWeek', () => {
  it('returns empty records when the user has none in the week', async () => {
    const out = await getMyWeek(userId, '2026-05-04')
    expect(out.weekStart).toBe('2026-05-04')
    expect(out.records).toEqual([])
    expect(out.stats.workingDays).toBe(5)
  })

  it('only includes records inside the 7-day window', async () => {
    const weekStart = '2026-05-04'
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date(Date.UTC(2026, 4, 4)),
        status: 'CLOSED',
        isLate: false,
        lateMinutes: 0,
      },
    })
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date(Date.UTC(2026, 4, 8)),
        status: 'CLOSED',
        isLate: true,
        lateMinutes: 30,
      },
    })
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date(Date.UTC(2026, 4, 11)),
        status: 'CLOSED',
        isLate: false,
        lateMinutes: 0,
      },
    })
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date(Date.UTC(2026, 4, 3)),
        status: 'CLOSED',
        isLate: false,
        lateMinutes: 0,
      },
    })
    const out = await getMyWeek(userId, weekStart)
    expect(out.records).toHaveLength(2)
    expect(out.stats.onTime).toBe(1)
    expect(out.stats.late).toBe(1)
  })

  it("does not return another user's records", async () => {
    const other = await prisma.user.create({
      data: {
        email: `other-week-${Date.now()}@test.local`,
        firstName: 'O',
        lastName: 'X',
        role: 'BUILDER',
        passwordHash: 'x',
      },
    })
    try {
      await prisma.attendanceRecord.create({
        data: {
          userId: other.id,
          date: new Date(Date.UTC(2026, 4, 4)),
          status: 'CLOSED',
        },
      })
      const out = await getMyWeek(userId, '2026-05-04')
      expect(out.records).toEqual([])
    } finally {
      await prisma.attendanceRecord.deleteMany({ where: { userId: other.id } })
      await prisma.user.delete({ where: { id: other.id } })
    }
  })
})
