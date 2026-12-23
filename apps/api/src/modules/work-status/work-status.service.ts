import type { Prisma, UserRole, WorkReviewStatus } from '@prisma/client'
import { BD_ROLES } from '@agencyos/types'
import type { WorkDayStatusDTO, WorkStatusReviewRow } from '@agencyos/types'
import type { DeclareBenchInput, OverrideWorkDayInput } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { isoWeekdayOf } from '@agencyos/validation'
import { policyOn } from '../../shared/lib/policy'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { getTeamMemberIds } from '../teams/teams.service'
import { formatBenchDuration, remainingBenchHours } from './work-status-capacity'
import { scopeWorkStatusMemberIds } from './work-status-scope'

export class WorkStatusError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'VALIDATION' | 'FORBIDDEN' | 'CONFLICT',
    message: string,
  ) {
    super(message)
  }
}

type AllocationInput = { expected: number; work: number; bench: number; leave: number }

const statusInclude = {
  benchRequests: { orderBy: { createdAt: 'desc' as const } },
} satisfies Prisma.WorkDayStatusInclude

const STATUS_SYNC_BATCH_SIZE = 10

type StatusWithRequests = Prisma.WorkDayStatusGetPayload<{ include: typeof statusInclude }>
type ReviewUserRow = {
  id: string
  firstName: string
  lastName: string
  avatarUrl: string | null
  role: 'OWNER' | 'BD' | 'BD_MANAGER' | 'BD_INTERN' | 'BUILDER' | 'TEAM_LEAD' | 'HR' | 'CLIENT'
  status: 'ACTIVE' | 'INACTIVE'
  workDayStatuses: StatusWithRequests[]
}

function reviewRow(row: ReviewUserRow): WorkStatusReviewRow {
  return {
    user: {
      id: row.id,
      firstName: row.firstName,
      lastName: row.lastName,
      avatarUrl: row.avatarUrl,
      role: row.role,
      status: row.status,
    },
    status: dto(row.workDayStatuses[0]),
  }
}

function dateFromStr(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function dateStr(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function minutes(value: string): number {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}

function hoursBetween(start: string, end: string): number {
  const from = minutes(start)
  let to = minutes(end)
  if (to <= from) to += 24 * 60
  return Math.round(((to - from) / 60) * 100) / 100
}

function dto(row: StatusWithRequests): WorkDayStatusDTO {
  return {
    id: row.id,
    userId: row.userId,
    date: dateStr(row.date),
    expectedHours: Number(row.expectedHours),
    approvedWorkHours: Number(row.approvedWorkHours),
    approvedBenchHours: Number(row.approvedBenchHours),
    approvedLeaveHours: Number(row.approvedLeaveHours),
    missingHours: Number(row.missingHours),
    status: row.status,
    reviewStatus: row.reviewStatus,
    benchRequests: row.benchRequests.map((r) => ({
      id: r.id,
      userId: r.userId,
      date: dateStr(r.date),
      hours: Number(r.hours),
      reason: r.reason,
      note: r.note,
      status: r.status,
      reviewedAt: r.reviewedAt?.toISOString() ?? null,
      reviewNote: r.reviewNote,
    })),
  }
}

function calculateAllocation(input: AllocationInput) {
  const missingHours = Math.max(
    0,
    Math.round((input.expected - input.work - input.bench - input.leave) * 100) / 100,
  )
  return { missingHours, status: missingHours > 0 ? 'MISSING' : 'COMPLETE' } as const
}

async function expectedHoursFor(
  userId: string,
  date: Date,
): Promise<{ hours: number; leadId: string | null }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      teamLeadId: true,
      shift: { select: { startTime: true, endTime: true, workingDays: true } },
      teamMemberships: {
        where: { team: { deletedAt: null } },
        select: { team: { select: { teamLeadId: true } } },
        take: 1,
      },
    },
  })
  if (!user) throw new WorkStatusError('NOT_FOUND', 'User not found')
  const leadId = user.teamMemberships[0]?.team.teamLeadId ?? user.teamLeadId ?? null
  const weekday = isoWeekdayOf(dateStr(date))
  if (user.shift) {
    if (!user.shift.workingDays.includes(weekday)) return { hours: 0, leadId }
    return { hours: hoursBetween(user.shift.startTime, user.shift.endTime), leadId }
  }
  const rules = policyOn(date)
  if (!rules.workingDays.includes(weekday)) return { hours: 0, leadId }
  return { hours: rules.standardHoursPerDay, leadId }
}

async function approvedLeaveHours(userId: string, date: Date, expected: number): Promise<number> {
  if (expected <= 0) return 0
  const requests = await prisma.leaveRequest.findMany({
    where: { userId, status: 'APPROVED', startDate: { lte: date }, endDate: { gte: date } },
    select: { kind: true, shortStart: true, shortEnd: true },
  })
  let total = 0
  for (const request of requests) {
    if (request.kind === 'FULL_DAY') total += expected
    if (request.kind === 'HALF_DAY') total += expected / 2
    if (request.kind === 'SHORT' && request.shortStart && request.shortEnd) {
      total += hoursBetween(request.shortStart, request.shortEnd)
    }
  }
  return Math.min(expected, Math.round(total * 100) / 100)
}

async function approvedWorkHours(userId: string, date: Date): Promise<number> {
  const agg = await prisma.timeEntry.aggregate({
    where: { userId, date },
    _sum: { hours: true },
  })
  return Number(agg._sum.hours ?? 0)
}

async function approvedBenchHours(userId: string, date: Date): Promise<number> {
  const agg = await prisma.benchRequest.aggregate({
    where: { userId, date, status: 'APPROVED' },
    _sum: { hours: true },
  })
  return Number(agg._sum.hours ?? 0)
}

async function hasPendingBench(userId: string, date: Date): Promise<boolean> {
  const count = await prisma.benchRequest.count({ where: { userId, date, status: 'PENDING' } })
  return count > 0
}

export async function syncWorkDayStatus(
  userId: string,
  rawDate: string | Date,
): Promise<WorkDayStatusDTO> {
  const date = typeof rawDate === 'string' ? dateFromStr(rawDate) : dateFromStr(dateStr(rawDate))
  const existing = await prisma.workDayStatus.findUnique({
    where: { userId_date: { userId, date } },
    include: statusInclude,
  })
  if (existing?.reviewStatus === 'OVERRIDDEN') return dto(existing)

  const expected = await expectedHoursFor(userId, date)
  const [work, bench, leave, pendingBench] = await Promise.all([
    approvedWorkHours(userId, date),
    approvedBenchHours(userId, date),
    approvedLeaveHours(userId, date, expected.hours),
    hasPendingBench(userId, date),
  ])
  const allocation = calculateAllocation({ expected: expected.hours, work, bench, leave })
  let reviewStatus: WorkReviewStatus =
    expected.hours === 0
      ? 'NOT_REQUIRED'
      : pendingBench || allocation.missingHours > 0
        ? 'PENDING'
        : 'APPROVED'
  if (existing?.reviewStatus === 'ESCALATED' && reviewStatus === 'PENDING') {
    reviewStatus = 'ESCALATED'
  }

  const row = await prisma.workDayStatus.upsert({
    where: { userId_date: { userId, date } },
    create: {
      userId,
      date,
      expectedHours: expected.hours,
      approvedWorkHours: work,
      approvedBenchHours: bench,
      approvedLeaveHours: leave,
      missingHours: allocation.missingHours,
      status: pendingBench ? 'PENDING_REVIEW' : allocation.status,
      reviewStatus,
      teamLeadId: expected.leadId,
    },
    update: {
      expectedHours: expected.hours,
      approvedWorkHours: work,
      approvedBenchHours: bench,
      approvedLeaveHours: leave,
      missingHours: allocation.missingHours,
      status: pendingBench ? 'PENDING_REVIEW' : allocation.status,
      reviewStatus,
      teamLeadId: expected.leadId,
    },
    include: statusInclude,
  })
  return dto(row)
}

export async function declareBench(
  userId: string,
  input: DeclareBenchInput,
): Promise<WorkDayStatusDTO> {
  const current = await syncWorkDayStatus(userId, input.date)
  const remaining = remainingBenchHours(current)
  if (remaining <= 0) throw new WorkStatusError('VALIDATION', 'No remaining hours to mark bench')
  if (input.hours > remaining) {
    throw new WorkStatusError(
      'VALIDATION',
      `Bench time cannot exceed ${formatBenchDuration(remaining)} remaining`,
    )
  }
  await prisma.benchRequest.create({
    data: {
      workDayStatusId: current.id,
      userId,
      date: dateFromStr(input.date),
      hours: input.hours,
      reason: input.reason,
      note: input.note || null,
    },
  })
  await prisma.workDayAuditEvent.create({
    data: { workDayStatusId: current.id, actorUserId: userId, type: 'BENCH_SUBMITTED' },
  })
  return syncWorkDayStatus(userId, input.date)
}

export async function listReviewQueue(
  teamId: string,
  date: string,
  memberId?: string,
): Promise<WorkStatusReviewRow[]> {
  const memberIds = scopeWorkStatusMemberIds(await getTeamMemberIds(teamId), memberId)
  if (memberIds.length === 0) return []
  await Promise.all(memberIds.map((userId) => syncWorkDayStatus(userId, date)))
  const rows = (await prisma.user.findMany({
    where: { id: { in: memberIds }, status: 'ACTIVE' },
    select: {
      ...USER_PUBLIC_SELECT,
      role: true,
      status: true,
      workDayStatuses: {
        where: { date: dateFromStr(date) },
        include: statusInclude,
        take: 1,
      },
    },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  })) as ReviewUserRow[]
  return rows.filter((row) => row.workDayStatuses[0]).map(reviewRow)
}

async function syncWorkDayStatusesInBatches(userIds: string[], date: string): Promise<void> {
  for (let i = 0; i < userIds.length; i += STATUS_SYNC_BATCH_SIZE) {
    await Promise.all(
      userIds.slice(i, i + STATUS_SYNC_BATCH_SIZE).map((id) => syncWorkDayStatus(id, date)),
    )
  }
}

export async function listExceptions(date: string): Promise<WorkStatusReviewRow[]> {
  const users: Array<{ id: string }> = await prisma.user.findMany({
    where: {
      status: 'ACTIVE',
      deletedAt: null,
      role: { in: ['BUILDER', ...BD_ROLES, 'TEAM_LEAD'] },
    },
    select: { id: true },
  })
  const userIds = users.map((user) => user.id)
  await syncWorkDayStatusesInBatches(userIds, date)
  const rows = (await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: {
      ...USER_PUBLIC_SELECT,
      role: true,
      status: true,
      workDayStatuses: {
        where: {
          date: dateFromStr(date),
          OR: [{ missingHours: { gt: 0 } }, { reviewStatus: { in: ['PENDING', 'ESCALATED'] } }],
        },
        include: statusInclude,
        take: 1,
      },
    },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  })) as ReviewUserRow[]
  return rows.filter((row) => row.workDayStatuses[0]).map(reviewRow)
}

export async function overrideWorkDay(
  actor: { userId: string; role: UserRole },
  id: string,
  input: OverrideWorkDayInput,
): Promise<WorkDayStatusDTO> {
  if (actor.role !== 'OWNER' && actor.role !== 'HR') {
    throw new WorkStatusError('FORBIDDEN', 'Only HR or OWNER can override work status')
  }
  const row = await prisma.workDayStatus.update({
    where: { id },
    data: {
      status: 'OVERRIDDEN',
      reviewStatus: 'OVERRIDDEN',
      overrideById: actor.userId,
      overrideReason: input.reason,
      reviewedById: actor.userId,
      reviewedAt: new Date(),
    },
    include: statusInclude,
  })
  await prisma.workDayAuditEvent.create({
    data: {
      workDayStatusId: row.id,
      actorUserId: actor.userId,
      type: 'OWNER_OVERRIDDEN',
      metadata: { reason: input.reason },
    },
  })
  return dto(row)
}
