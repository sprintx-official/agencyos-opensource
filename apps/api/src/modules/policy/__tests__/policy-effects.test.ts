import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Policy } from '@agencyos/validation'

const mocks = vi.hoisted(() => {
  const model = () => ({
    findMany: vi.fn(async (): Promise<unknown[]> => []),
    findUnique: vi.fn(async (): Promise<unknown> => null),
    findFirst: vi.fn(async (): Promise<unknown> => null),
    groupBy: vi.fn(async (): Promise<unknown[]> => []),
    count: vi.fn(async () => 0),
    create: vi.fn(),
  })
  return {
    prisma: {
      leaveRequest: model(),
      leaveAllocation: model(),
      leaveDeduction: model(),
      employeeHrProfile: model(),
      attendanceRecord: model(),
      meeting: model(),
      holiday: model(),
      task: model(),
      blocker: model(),
      user: model(),
      policyVersion: model(),
      activityLog: model(),
      $transaction: vi.fn(),
    },
    dispatch: vi.fn(),
  }
})
vi.mock('../../../shared/lib/prisma', () => ({ prisma: mocks.prisma }))
vi.mock('../../../shared/socket', () => ({ getIO: () => ({}) }))
vi.mock('../../notifications/notification-dispatcher', () => ({ dispatch: mocks.dispatch }))

import { loadPolicy, policyOn, setPolicyVersions } from '../../../shared/lib/policy'
import { computeLate } from '../../attendance/shift.service'
import { todayLocalDate } from '../../attendance/attendance.service'
import { getMyMonth } from '../../attendance/attendance.self.service'
import { applyLeave, getBalance } from '../../leaves/leaves.service'
import { normalizeShortPolicy } from '../../leaves/leaves.policy'
import { anniversaryLeaveEnabled } from '../../leaves/leave-rules'
import { processAttendanceCheckoutReminders } from '../../cron/attendance-checkout-reminders'
import { processMeetingReminders } from '../../cron/meeting-reminders'
import { processTaskDueReminders } from '../../cron/task-due-reminders'
import { processBlockerDueReminders } from '../../cron/blocker-due-reminders'
import {
  workingDays,
  workingHoursPerPerson,
} from '../../team-lead-dashboard/team-lead-dashboard.service'
import { normalizeWorkingDays } from '../../meetings/meeting-schedules.shared'

const NOW = new Date('2026-12-09T06:00:00.000Z') // Wednesday, 11:00 in Karachi
const HOUR = 3_600_000
const set = (changes: Partial<Policy>, effectiveFrom = '2026-12-01') =>
  setPolicyVersions([{ effectiveFrom, changes }])

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  vi.clearAllMocks()
  setPolicyVersions([])
  mocks.prisma.$transaction.mockImplementation(async (run) => run(mocks.prisma))
})
afterEach(() => vi.useRealTimers())

const shift = { startTime: '09:00', endTime: '18:00', graceMinutes: null, workingDays: [3] }
const at = (time: string, date = '2026-12-09') => new Date(`${date}T${time}:00+05:00`)

describe('lateness', () => {
  it('allows 20 minutes by default and follows a new grace period', () => {
    expect(computeLate({ shift, checkInAt: at('09:20') }).isLate).toBe(false)
    set({ defaultGraceMinutes: 5 })
    expect(computeLate({ shift, checkInAt: at('09:20') })).toMatchObject({
      isLate: true,
      lateMinutes: 20,
      snapshot: { graceMinutesApplied: 5 },
    })
  })

  it('keeps a shift’s own grace period', () => {
    set({ defaultGraceMinutes: 0 })
    expect(
      computeLate({ shift: { ...shift, graceMinutes: 30 }, checkInAt: at('09:25') }).isLate,
    ).toBe(false)
  })

  it('judges a date before the change by the old rule', () => {
    set({ defaultGraceMinutes: 5 }, '2026-12-05')
    expect(computeLate({ shift, checkInAt: at('09:20', '2026-12-02') }).isLate).toBe(false)
  })

  it('moves the company day with the time zone', () => {
    const late = new Date('2026-12-09T20:00:00Z')
    expect(todayLocalDate(late).toISOString()).toContain('2026-12-10')
    set({ timezone: 'Europe/London' })
    expect(todayLocalDate(late).toISOString()).toContain('2026-12-09')
  })
})

describe('working days and hours', () => {
  it('counts Monday to Friday and 8 hours by default, then the configured week', async () => {
    const date = new Date('2026-12-09T00:00:00Z')
    expect(workingDays('week', date)).toBe(5)
    expect(workingHoursPerPerson('week', date)).toBe(40)
    expect((await getMyMonth('u', '2026-12')).stats.workingDays).toBe(23)
    expect(normalizeWorkingDays(null)).toEqual([1, 2, 3, 4, 5])
    set({ workingDays: [1, 2, 3, 4, 5, 7], standardHoursPerDay: 6 })
    expect(workingDays('week', date)).toBe(6)
    expect(workingHoursPerPerson('week', date)).toBe(36)
    expect((await getMyMonth('u', '2026-12')).stats.workingDays).toBe(27)
    expect(normalizeWorkingDays(null)).toEqual([0, 1, 2, 3, 4, 5])
  })
})

const short = (start: string, end: string) => ({
  userId: 'u',
  kind: 'SHORT' as const,
  startDate: '2026-12-09',
  shortStart: start,
  shortEnd: end,
})

describe('leave rules', () => {
  it('limits short leave to 120 minutes and 3 a month by default', async () => {
    mocks.prisma.leaveRequest.count.mockResolvedValue(2)
    await expect(
      normalizeShortPolicy(mocks.prisma as never, short('09:00', '11:00')),
    ).resolves.toMatchObject({ kind: 'SHORT' })
    await expect(
      normalizeShortPolicy(mocks.prisma as never, short('09:00', '11:01')),
    ).rejects.toMatchObject({ code: 'SHORT_TOO_LONG' })
  })

  it('applies a new short-leave limit, length and half-day split', async () => {
    mocks.prisma.leaveRequest.count.mockResolvedValue(1)
    set({ shortLeaveMonthlyLimit: 1, shortLeaveMaxMinutes: 180, halfDaySplitTime: '14:00' })
    await expect(
      normalizeShortPolicy(mocks.prisma as never, short('13:00', '16:00')),
    ).resolves.toMatchObject({ kind: 'HALF_DAY', half: 'FIRST' })
  })

  it('grants no days by default and the quota once set', async () => {
    const annual = async () =>
      (await getBalance('u', 2026)).buckets.find((bucket) => bucket.type === 'ANNUAL')!.remaining
    expect(await annual()).toBe(0)
    set({ annualLeaveQuotaDays: 14 })
    expect(await annual()).toBe(14)
  })

  it('keeps a finished year on the quota it ended with', async () => {
    set({ annualLeaveQuotaDays: 14 })
    const past = (await getBalance('u', 2025)).buckets.find((bucket) => bucket.type === 'ANNUAL')!
    expect(past.allocated).toBe(0)
  })

  it('prefers the allocation HR set over the company quota', async () => {
    mocks.prisma.leaveAllocation.findMany.mockResolvedValue([{ type: 'ANNUAL', totalDays: 3 }])
    set({ annualLeaveQuotaDays: 14 })
    const bucket = (await getBalance('u', 2026)).buckets.find((b) => b.type === 'ANNUAL')!
    expect(bucket.allocated).toBe(3)
  })

  it('refuses a leave type that has been switched off', async () => {
    set({ enabledLeaveTypes: ['SICK'] })
    await expect(
      applyLeave('u', {
        type: 'ANNUAL',
        kind: 'FULL_DAY',
        startDate: '2026-12-10',
        endDate: '2026-12-10',
        reason: 'x',
      }),
    ).rejects.toMatchObject({ code: 'TYPE_DISABLED' })
  })

  it.each([
    [true, 'boss'],
    [false, null],
  ])('with the manager step %s, sends the request to %s', async (managerEndorsement, manager) => {
    mocks.prisma.employeeHrProfile.findUnique.mockResolvedValue({
      reportsTo: { userId: 'boss', user: { status: 'ACTIVE', deletedAt: null } },
    })
    mocks.prisma.leaveRequest.create.mockRejectedValue(new Error('stop'))
    set({ managerEndorsement })
    await expect(
      applyLeave('u', {
        type: 'SICK',
        kind: 'FULL_DAY',
        startDate: '2026-12-10',
        endDate: '2026-12-10',
        reason: 'x',
      }),
    ).rejects.toThrow('stop')
    expect(mocks.prisma.leaveRequest.create.mock.calls[0][0].data.managerUserId).toBe(manager)
  })

  it('uses calendar years unless the environment or an admin says otherwise', () => {
    const date = new Date('2026-12-09T00:00:00Z')
    expect(anniversaryLeaveEnabled(date)).toBe(false)
    vi.stubEnv('LEAVE_ANNIVERSARY_ENABLED', 'true')
    expect(anniversaryLeaveEnabled(date)).toBe(true)
    set({ leaveYearBasis: 'CALENDAR' })
    expect(anniversaryLeaveEnabled(date)).toBe(false)
    vi.unstubAllEnvs()
  })
})

const span = (call: { where: Record<string, { lt?: Date; lte?: Date; gt?: Date }> }, key: string) =>
  ((call.where[key].lte ?? call.where[key].lt)!.getTime() - NOW.getTime()) / HOUR

describe('reminder windows', () => {
  const run = async () => {
    await processAttendanceCheckoutReminders()
    await processMeetingReminders()
    await processTaskDueReminders()
    await processBlockerDueReminders()
    const arg = (model: keyof typeof mocks.prisma) =>
      (mocks.prisma[model] as { findMany: { mock: { lastCall?: unknown[] } } }).findMany.mock
        .lastCall![0] as never
    return [
      span(arg('attendanceRecord'), 'checkedInAt'),
      span(arg('meeting'), 'startTime'),
      span(arg('task'), 'dueDate'),
      span(arg('blocker'), 'dueDate'),
    ]
  }

  it('keeps 8h, 15min, 24h and 24h by default', async () => {
    expect(await run()).toEqual([-8, 0.25, 24, 24])
  })

  it('follows the configured windows', async () => {
    set({
      checkoutReminderHours: 10,
      meetingReminderMinutes: 30,
      taskDueReminderHours: 48,
      blockerDueReminderHours: 2,
    })
    expect(await run()).toEqual([-10, 0.5, 48, 2])
  })
})

describe('loading stored rules', () => {
  it('reads saved changes and ignores a corrupt one', async () => {
    mocks.prisma.policyVersion.findMany.mockResolvedValue([
      { effectiveFrom: new Date('2026-12-01'), changes: { defaultGraceMinutes: 7 } },
      { effectiveFrom: new Date('2026-12-02'), changes: { defaultGraceMinutes: 'soon' } },
    ])
    await loadPolicy()
    expect(policyOn('2026-12-09').defaultGraceMinutes).toBe(7)
  })
})
