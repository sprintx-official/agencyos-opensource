import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getPeopleDayDetail, getPeopleOverview } from './people-overview.service'
import { requireId, requireIds } from '../../shared/lib/test-cleanup-guard'

let memberId: string
let ownerId: string
let clientId: string
let taskId: string

const from = '2026-07-14'
const mid = '2026-07-15'
const outside = '2026-07-16'

function d(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`)
}

beforeAll(async () => {
  const ts = Date.now()
  const member = await prisma.user.create({
    data: {
      email: `people-overview-member-${ts}@test.local`,
      firstName: 'Aaa',
      lastName: 'Member',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  const owner = await prisma.user.create({
    data: {
      email: `people-overview-owner-${ts}@test.local`,
      firstName: 'Owner',
      lastName: 'Excluded',
      role: 'OWNER',
      passwordHash: 'x',
    },
  })
  const client = await prisma.user.create({
    data: {
      email: `people-overview-client-${ts}@test.local`,
      firstName: 'Client',
      lastName: 'Excluded',
      role: 'CLIENT',
      passwordHash: 'x',
    },
  })
  memberId = member.id
  ownerId = owner.id
  clientId = client.id

  // Tracked hours: 2h in range + 3h in range + 5h OUTSIDE the range (must be ignored)
  await prisma.timeEntry.createMany({
    data: [
      { userId: memberId, date: d(from), hours: 2 },
      { userId: memberId, date: d(mid), hours: 3 },
      { userId: memberId, date: d(outside), hours: 5 },
    ],
  })

  const task = await prisma.task.create({
    data: {
      title: 'Test tracked task',
      assignedToId: memberId,
      assignedById: memberId,
    },
  })
  taskId = task.id
  await prisma.timeEntry.updateMany({
    where: { userId: requireId(memberId), date: d(from) },
    data: { taskId },
  })

  // Bench + leave for the first day
  await prisma.workDayStatus.create({
    data: {
      userId: memberId,
      date: d(from),
      expectedHours: 8,
      approvedWorkHours: 5,
      approvedBenchHours: 2,
      approvedLeaveHours: 1,
      missingHours: 0,
    },
  })

  // Day 1: two segments (3h + 4h = 7h worked) split by a 1h break → break excluded.
  await prisma.attendanceRecord.create({
    data: {
      userId: memberId,
      date: d(from),
      status: 'CLOSED',
      isLate: true,
      lateMinutes: 15,
      checkedInAt: new Date(`${from}T09:00:00.000Z`),
      checkedOutAt: new Date(`${from}T17:00:00.000Z`),
      segments: {
        create: [
          {
            location: 'OFFICE',
            startedAt: new Date(`${from}T09:00:00.000Z`),
            endedAt: new Date(`${from}T12:00:00.000Z`),
          },
          {
            location: 'OFFICE',
            startedAt: new Date(`${from}T13:00:00.000Z`),
            endedAt: new Date(`${from}T17:00:00.000Z`),
          },
        ],
      },
      breaks: {
        create: [
          {
            startedAt: new Date(`${from}T12:00:00.000Z`),
            endedAt: new Date(`${from}T13:00:00.000Z`),
          },
        ],
      },
    },
  })

  // Day 2: missed checkout, open segment (netMs 0 → not present)
  await prisma.attendanceRecord.create({
    data: {
      userId: memberId,
      date: d(mid),
      status: 'MISSED_CHECKOUT',
      isLate: false,
      checkedInAt: new Date(`${mid}T09:00:00.000Z`),
      segments: {
        create: [
          { location: 'REMOTE', startedAt: new Date(`${mid}T09:00:00.000Z`), endedAt: null },
        ],
      },
    },
  })
})

afterAll(async () => {
  await prisma.attendanceSegment.deleteMany({ where: { record: { userId: requireId(memberId) } } })
  await prisma.attendanceBreak.deleteMany({ where: { record: { userId: requireId(memberId) } } })
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(memberId) } })
  await prisma.timeEntry.deleteMany({ where: { userId: requireId(memberId) } })
  await prisma.task.delete({ where: { id: taskId } })
  await prisma.workDayStatus.deleteMany({ where: { userId: requireId(memberId) } })
  await prisma.user.deleteMany({ where: { id: { in: requireIds(memberId, ownerId, clientId) } } })
  await prisma.$disconnect()
})

describe('getPeopleOverview', () => {
  it('rolls up tracked, worked (net of breaks), bench, leave and flags per person', async () => {
    const result = await getPeopleOverview(from, mid)
    const row = result.rows.find((r) => r.user.id === memberId)
    expect(row).toBeDefined()
    expect(row!.trackedHours).toBe(5) // 2 + 3, the 5h on 07-16 is outside the range
    expect(row!.workedHours).toBe(7) // 3h + 4h segments, the 1h break excluded
    expect(row!.benchHours).toBe(2)
    expect(row!.leaveHours).toBe(1)
    expect(row!.daysPresent).toBe(1) // only day 1 has net worked time
    expect(row!.lateDays).toBe(1)
    expect(row!.missedCheckouts).toBe(1)
    expect(row!.daily).toHaveLength(2)
  }, 30000)

  it('excludes OWNER and CLIENT users from the roster', async () => {
    const result = await getPeopleOverview(from, mid)
    const ids = result.rows.map((r) => r.user.id)
    expect(ids).not.toContain(ownerId)
    expect(ids).not.toContain(clientId)
  }, 30000)
})

describe('getPeopleDayDetail', () => {
  it('returns attendance, time entries and work-day ledger for a person on a day', async () => {
    const detail = await getPeopleDayDetail(memberId, from)
    expect(detail).not.toBeNull()
    expect(detail!.attendance?.status).toBe('CLOSED')
    expect(detail!.timeEntries.reduce((s, e) => s + e.hours, 0)).toBe(2)
    const taskEntry = detail!.timeEntries.find((entry) => entry.taskId === taskId)
    expect(taskEntry).toMatchObject({ taskId, taskTitle: 'Test tracked task' })
    expect(detail!.workDayStatus?.approvedBenchHours).toBe(2)
    expect(detail!.workDayStatus?.approvedLeaveHours).toBe(1)
  }, 30000)

  it('returns null for an OWNER (not on the roster)', async () => {
    expect(await getPeopleDayDetail(ownerId, from)).toBeNull()
  }, 30000)
})
