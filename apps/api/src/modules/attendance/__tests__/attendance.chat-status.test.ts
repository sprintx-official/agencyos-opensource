import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { prisma } from '../../../shared/lib/prisma'
import { getChatAttendanceStatus } from '../attendance.chat-status.service'

const mocks = vi.hoisted(() => ({
  getTeamDaily: vi.fn(),
}))

vi.mock('../attendance.team.service', () => ({
  getTeamDaily: mocks.getTeamDaily,
}))

const userId = randomUUID()
const now = new Date('2026-09-06T20:30:00.000Z')
const companyDate = '2026-09-07'

function attendanceRecord(openBreak = false) {
  return {
    id: 'attendance-1',
    userId,
    date: companyDate,
    status: 'OPEN',
    checkedInAt: '2026-09-07T04:00:00.000Z',
    checkedOutAt: null,
    leaveReason: null,
    leaveNote: null,
    note: null,
    segments: [],
    breaks: openBreak
      ? [{ id: 'break-1', startedAt: '2026-09-07T06:00:00.000Z', endedAt: null }]
      : [],
    totals: { netMs: 0, breakMs: 0, officeMs: 0, remoteMs: 0 },
    expectedStart: '09:00',
    expectedEnd: '18:00',
    graceMinutesApplied: 20,
    isLate: false,
    lateMinutes: 0,
  }
}

function teamDay(
  presence: 'PRESENT' | 'UPCOMING_SHIFT' | 'OVERDUE' | 'UNSCHEDULED' | 'ON_LEAVE',
  record: ReturnType<typeof attendanceRecord> | null = null,
) {
  return {
    date: companyDate,
    summary: { totalStrength: 1, present: 0, notPresent: 0, late: 0, onLeave: 0, remote: 0 },
    rows: [
      {
        user: {
          id: userId,
          firstName: 'Chat',
          lastName: 'Member',
          avatarUrl: null,
          role: 'BUILDER',
          status: 'ACTIVE',
        },
        department: null,
        presence,
        record,
      },
    ],
  }
}

async function createLeave(status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED') {
  await prisma.leaveRequest.create({
    data: {
      userId,
      type: 'ANNUAL',
      kind: 'FULL_DAY',
      startDate: new Date('2026-09-06T00:00:00.000Z'),
      endDate: new Date('2026-09-08T00:00:00.000Z'),
      totalDays: 3,
      reason: 'Private reason must not affect the public status',
      status,
    },
  })
}

beforeAll(async () => {
  await prisma.user.create({
    data: {
      id: userId,
      email: `chat-attendance-status-${Date.now()}@test.local`,
      firstName: 'Chat',
      lastName: 'Member',
      role: 'BUILDER',
      passwordHash: 'x',
      status: 'ACTIVE',
    },
  })
})

afterAll(async () => {
  await prisma.leaveRequest.deleteMany({ where: { userId } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  vi.clearAllMocks()
  await prisma.leaveRequest.deleteMany({ where: { userId } })
  mocks.getTeamDaily.mockResolvedValue(teamDay('OVERDUE'))
})

describe('getChatAttendanceStatus', () => {
  it.each(['PENDING', 'APPROVED'] as const)(
    'maps a current %s leave request to ON_LEAVE without exposing its approval state',
    async (status) => {
      await createLeave(status)

      await expect(getChatAttendanceStatus(userId, now)).resolves.toBe('ON_LEAVE')
    },
  )

  it.each(['REJECTED', 'CANCELLED'] as const)(
    'ignores a current %s leave request',
    async (status) => {
      await createLeave(status)

      await expect(getChatAttendanceStatus(userId, now)).resolves.toBe('ABSENT')
    },
  )

  it('gives current leave precedence over an open attendance break', async () => {
    await createLeave('PENDING')
    mocks.getTeamDaily.mockResolvedValue(teamDay('PRESENT', attendanceRecord(true)))

    await expect(getChatAttendanceStatus(userId, now)).resolves.toBe('ON_LEAVE')
  })

  it('maps an open break to ON_BREAK', async () => {
    mocks.getTeamDaily.mockResolvedValue(teamDay('PRESENT', attendanceRecord(true)))

    await expect(getChatAttendanceStatus(userId, now)).resolves.toBe('ON_BREAK')
  })

  it('maps a checked-in attendance row to PRESENT', async () => {
    mocks.getTeamDaily.mockResolvedValue(teamDay('PRESENT', attendanceRecord()))

    await expect(getChatAttendanceStatus(userId, now)).resolves.toBe('PRESENT')
  })

  it('maps the Attendance module overdue state to ABSENT', async () => {
    mocks.getTeamDaily.mockResolvedValue(teamDay('OVERDUE'))

    await expect(getChatAttendanceStatus(userId, now)).resolves.toBe('ABSENT')
  })

  it.each(['UPCOMING_SHIFT', 'UNSCHEDULED'] as const)(
    'does not expose a badge for the Attendance module %s state',
    async (presence) => {
      mocks.getTeamDaily.mockResolvedValue(teamDay(presence))

      await expect(getChatAttendanceStatus(userId, now)).resolves.toBeNull()
    },
  )

  it('uses the company-local day for both leave coverage and daily attendance', async () => {
    await prisma.leaveRequest.create({
      data: {
        userId,
        type: 'CASUAL',
        kind: 'FULL_DAY',
        startDate: new Date(`${companyDate}T00:00:00.000Z`),
        endDate: new Date(`${companyDate}T00:00:00.000Z`),
        totalDays: 1,
        reason: 'Boundary fixture',
        status: 'PENDING',
      },
    })

    await expect(getChatAttendanceStatus(userId, now)).resolves.toBe('ON_LEAVE')
    expect(mocks.getTeamDaily).toHaveBeenCalledWith(companyDate, [userId])
  })
})
