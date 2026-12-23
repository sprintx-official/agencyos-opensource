import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { checkIn, checkOut, todayLocalDate } from '../attendance.service'
import { getTeamDaily, getTeamMonthly, getTeamWeekly } from '../attendance.team.service'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

const userIds: string[] = []
let clientId: string

beforeAll(async () => {
  for (let i = 0; i < 2; i++) {
    const u = await prisma.user.create({
      data: {
        email: `team-${i}-${Date.now()}@test.local`,
        firstName: `U${i}`,
        lastName: 'X',
        role: i === 0 ? 'BUILDER' : 'BD',
        passwordHash: 'x',
        status: 'ACTIVE',
      },
    })
    userIds.push(u.id)
  }
  await prisma.employeeHrProfile.create({
    data: {
      userId: userIds[0],
      employeeCode: `TEAM-${Date.now()}`,
      department: 'Engineering',
      createdById: userIds[0],
    },
  })
  const client = await prisma.user.create({
    data: {
      email: `team-client-${Date.now()}@test.local`,
      firstName: 'Client',
      lastName: 'User',
      role: 'CLIENT',
      passwordHash: 'x',
      status: 'ACTIVE',
    },
  })
  clientId = client.id
})

afterAll(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: { in: userIds } } })
  await prisma.employeeHrProfile.deleteMany({ where: { userId: { in: userIds } } })
  await prisma.user.deleteMany({ where: { id: { in: [...userIds, requireId(clientId)] } } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: { in: userIds } } })
})

describe('getTeamDaily', () => {
  it('includes all active non-HR/OWNER users with their record (or null)', async () => {
    await checkIn(userIds[0], 'OFFICE')
    await checkOut(userIds[0])
    const today = todayLocalDate().toISOString().slice(0, 10)
    const out = await getTeamDaily(today)
    expect(out.date).toBe(today)
    expect(out.rows.length).toBeGreaterThanOrEqual(2)
    const u0 = out.rows.find((r) => r.user.id === userIds[0])
    const u1 = out.rows.find((r) => r.user.id === userIds[1])
    expect(u0?.record?.status).toBe('CLOSED')
    expect(u1?.record).toBeNull()
    expect(out.rows.some((r) => r.user.id === clientId)).toBe(false)
  })

  it('excludes clients from an explicitly scoped roster', async () => {
    const today = todayLocalDate().toISOString().slice(0, 10)
    const out = await getTeamDaily(today, [userIds[0], clientId])
    expect(out.rows.map((r) => r.user.id)).toEqual([userIds[0]])
  })

  it('returns scoped totals, presence, and employee departments', async () => {
    await checkIn(userIds[0], 'OFFICE')
    await checkOut(userIds[0])
    const today = todayLocalDate().toISOString().slice(0, 10)
    const out = await getTeamDaily(today, userIds)

    expect(out.summary.totalStrength).toBe(2)
    expect(out.summary.present).toBe(1)
    expect(out.rows.find((row) => row.user.id === userIds[0])?.department).toBe('Engineering')
    expect(out.rows.find((row) => row.user.id === userIds[1])?.department).toBeNull()
  })
})

describe('getTeamWeekly', () => {
  it('returns 7 day cells per user with O/R split', async () => {
    await checkIn(userIds[0], 'OFFICE')
    await checkOut(userIds[0])
    const today = todayLocalDate()
    const day = today.getUTCDay()
    const monday = new Date(today)
    monday.setUTCDate(today.getUTCDate() - ((day + 6) % 7))
    const weekStart = monday.toISOString().slice(0, 10)
    const out = await getTeamWeekly(weekStart)
    expect(out.weekStart).toBe(weekStart)
    expect(out.users.length).toBeGreaterThanOrEqual(2)
    const u0 = out.users.find((u) => u.user.id === userIds[0])!
    expect(u0.days).toHaveLength(7)
    expect(u0.totals.officeMs).toBeGreaterThan(0)
    expect(out.users.some((u) => u.user.id === clientId)).toBe(false)
  })
})

describe('getTeamMonthly', () => {
  it('returns per-user totals + heatmap days', async () => {
    await checkIn(userIds[0], 'REMOTE')
    await checkOut(userIds[0])
    const today = todayLocalDate()
    const month = today.toISOString().slice(0, 7)
    const out = await getTeamMonthly(month)
    expect(out.month).toBe(month)
    const u0 = out.users.find((u) => u.user.id === userIds[0])!
    expect(u0.daysPresent).toBe(1)
    expect(u0.workdaysInMonth).toBe(0)
    expect(u0.heatmap.length).toBeGreaterThanOrEqual(28)
    expect(u0.totals.remoteMs).toBeGreaterThan(0)
    expect(out.users.some((u) => u.user.id === clientId)).toBe(false)
  })

  it('counts NO_SHOW records as absences instead of missed checkouts', async () => {
    const rec = await checkIn(userIds[0], 'OFFICE')
    await prisma.attendanceRecord.update({
      where: { id: rec.id },
      data: { status: 'NO_SHOW' },
    })
    const month = todayLocalDate().toISOString().slice(0, 7)
    const out = await getTeamMonthly(month)
    const u0 = out.users.find((u) => u.user.id === userIds[0])!
    expect(u0.missedCheckouts).toBe(0)
    expect(u0.summary.absent).toBe(1)
  })

  it('returns schedule-aware summary and full day records', async () => {
    const shift = await prisma.shift.create({
      data: {
        name: `Monthly detail ${Date.now()}`,
        startTime: '11:00',
        endTime: '20:00',
        graceMinutes: 20,
        workingDays: [1, 2, 3, 4, 5],
      },
    })
    await prisma.user.update({ where: { id: userIds[0] }, data: { shiftId: shift.id } })

    try {
      await prisma.attendanceRecord.create({
        data: {
          userId: userIds[0],
          date: new Date('2026-07-06T00:00:00.000Z'),
          status: 'CLOSED',
          checkedInAt: new Date('2026-07-06T06:35:00.000Z'),
          checkedOutAt: new Date('2026-07-06T15:00:00.000Z'),
          expectedStart: '11:00',
          expectedEnd: '20:00',
          graceMinutesApplied: 20,
          isLate: true,
          lateMinutes: 15,
          segments: {
            create: {
              location: 'OFFICE',
              startedAt: new Date('2026-07-06T06:35:00.000Z'),
              endedAt: new Date('2026-07-06T15:00:00.000Z'),
            },
          },
        },
      })
      await prisma.attendanceRecord.create({
        data: {
          userId: userIds[0],
          date: new Date('2026-07-07T00:00:00.000Z'),
          status: 'ON_LEAVE',
          leaveReason: 'SICK',
          leaveNote: 'Flu',
        },
      })

      const out = await getTeamMonthly('2026-07', [userIds[0]])
      const user = out.users[0]

      expect(user.summary.late).toBe(1)
      expect(user.summary.totalLateMinutes).toBe(15)
      expect(user.summary.leaves.sick).toBe(1)
      expect(user.summary.absent).toBeGreaterThan(0)
      expect(
        user.heatmap.find((day) => day.date === '2026-07-06')?.record?.checkedInAt,
      ).not.toBeNull()
      expect(user.heatmap.find((day) => day.date === '2026-07-04')?.state).toBe('OFF_DAY')
      expect(user.daysPresent).toBe(user.summary.present)
      expect(user.workdaysInMonth).toBe(user.summary.scheduledWorkdays)
    } finally {
      await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userIds[0]) } })
      await prisma.user.update({ where: { id: userIds[0] }, data: { shiftId: null } })
      await prisma.shift.delete({ where: { id: shift.id } })
    }
  })
})
