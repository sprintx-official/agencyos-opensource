import type { BenchRequest } from '@prisma/client'
import type {
  BenchRequestDTO,
  BulkBenchPreview,
  BulkBenchPreviewRow,
  BulkBenchPreviewTotals,
  UserSummary,
  WorkDayStatusDTO,
} from '@agencyos/types'
import type { BulkBenchPreviewInput } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { COMPANY_TZ_OFFSET_MINUTES } from '../attendance/shift.service'
import { formatBenchDuration, remainingBenchHours } from './work-status-capacity'
import { companyDateString } from './work-status-bulk-period'
import { resolveBulkBenchContext, type WorkStatusActor } from './work-status-bulk-context'
import { canReviewBenchRequest } from './work-status-permissions'
import { syncWorkDayStatus, WorkStatusError } from './work-status.service'

const SYNC_BATCH_SIZE = 10

function pendingHours(status: WorkDayStatusDTO): number {
  return (
    Math.round(
      status.benchRequests
        .filter((request) => request.status === 'PENDING')
        .reduce((total, request) => total + request.hours, 0) * 100,
    ) / 100
  )
}

function baseRow(
  user: UserSummary,
  status: WorkDayStatusDTO,
  remaining: number,
): BulkBenchPreviewRow {
  return {
    key: `${user.id}:${status.date}`,
    user,
    date: status.date,
    requestId: null,
    expectedHours: status.expectedHours,
    approvedWorkHours: status.approvedWorkHours,
    approvedLeaveHours: status.approvedLeaveHours,
    approvedBenchHours: status.approvedBenchHours,
    pendingBenchHours: pendingHours(status),
    remainingHours: remaining,
    proposedHours: remaining,
    reason: null,
    note: null,
    eligible: true,
    skipReason: null,
  }
}

function standardSkipReason(
  user: UserSummary,
  status: WorkDayStatusDTO,
  remaining: number,
  today: string,
): string | null {
  if (status.date > today) return 'Future date'
  if (user.status !== 'ACTIVE') return 'User is inactive'
  if (status.reviewStatus === 'OVERRIDDEN') return 'This work day was overridden'
  if (status.expectedHours <= 0) return 'Non-working day'
  if (status.approvedLeaveHours >= status.expectedHours) return 'Full-day leave'
  if (remaining <= 0) {
    const pending = pendingHours(status)
    return pending > 0
      ? `${formatBenchDuration(pending)} is pending approval`
      : 'No remaining hours'
  }
  return null
}

function unavailableRow(user: UserSummary, date: string, message: string): BulkBenchPreviewRow {
  return {
    key: `${user.id}:${date}`,
    user,
    date,
    requestId: null,
    expectedHours: 0,
    approvedWorkHours: 0,
    approvedLeaveHours: 0,
    approvedBenchHours: 0,
    pendingBenchHours: 0,
    remainingHours: 0,
    proposedHours: 0,
    reason: null,
    note: null,
    eligible: false,
    skipReason: message,
  }
}

export function buildAddPreviewRow(
  user: UserSummary,
  status: WorkDayStatusDTO,
  today: string,
): BulkBenchPreviewRow {
  const remaining = remainingBenchHours(status)
  const row = baseRow(user, status, remaining)
  const skipReason = standardSkipReason(user, status, remaining, today)
  return skipReason ? { ...row, proposedHours: 0, eligible: false, skipReason } : row
}

export function buildApprovalPreviewRow(
  user: UserSummary,
  status: WorkDayStatusDTO,
  request: BenchRequestDTO,
  canReview: boolean,
  today: string,
): BulkBenchPreviewRow {
  const remaining = remainingBenchHours(status, { ignoreRequestId: request.id })
  const row = {
    ...baseRow(user, status, remaining),
    key: request.id,
    requestId: request.id,
    proposedHours: request.hours,
    reason: request.reason,
    note: request.note,
  }
  if (!canReview) {
    return {
      ...row,
      eligible: false,
      skipReason: 'You cannot approve your own bench request',
    }
  }
  const standard = standardSkipReason(user, status, remaining, today)
  const skipReason =
    standard ??
    (request.hours > remaining
      ? `Capacity changed; only ${formatBenchDuration(remaining)} remains`
      : null)
  return skipReason ? { ...row, eligible: false, skipReason } : row
}

export function summarizeBulkBenchPreview(rows: BulkBenchPreviewRow[]): BulkBenchPreviewTotals {
  const eligible = rows.filter((row) => row.eligible)
  return {
    people: new Set(rows.map((row) => row.user.id)).size,
    eligibleRows: eligible.length,
    skippedRows: rows.length - eligible.length,
    proposedHours:
      Math.round(eligible.reduce((total, row) => total + row.proposedHours, 0) * 100) / 100,
  }
}

async function syncPairs(
  pairs: Array<{ userId: string; date: string }>,
): Promise<Map<string, WorkDayStatusDTO>> {
  const statuses = new Map<string, WorkDayStatusDTO>()
  for (let index = 0; index < pairs.length; index += SYNC_BATCH_SIZE) {
    const batch = pairs.slice(index, index + SYNC_BATCH_SIZE)
    const rows = await Promise.all(
      batch.map(async (pair) => ({
        key: `${pair.userId}:${pair.date}`,
        status: await syncWorkDayStatus(pair.userId, pair.date),
      })),
    )
    rows.forEach((row) => statuses.set(row.key, row.status))
  }
  return statuses
}

function requestDto(request: {
  id: string
  userId: string
  date: Date
  hours: unknown
  reason: BenchRequestDTO['reason']
  note: string | null
  status: BenchRequestDTO['status']
  reviewedAt: Date | null
  reviewNote: string | null
}): BenchRequestDTO {
  return {
    ...request,
    date: request.date.toISOString().slice(0, 10),
    hours: Number(request.hours),
    reviewedAt: request.reviewedAt?.toISOString() ?? null,
  }
}

async function previewAdds(
  users: UserSummary[],
  dates: string[],
  today: string,
): Promise<BulkBenchPreviewRow[]> {
  if (users.length * dates.length > 1000) {
    throw new WorkStatusError('VALIDATION', 'Select 1,000 or fewer bench entries')
  }
  const rows: BulkBenchPreviewRow[] = []
  const syncable: Array<{ userId: string; date: string }> = []
  for (const user of users) {
    for (const date of dates) {
      if (date > today) rows.push(unavailableRow(user, date, 'Future date'))
      else if (user.status !== 'ACTIVE') rows.push(unavailableRow(user, date, 'User is inactive'))
      else syncable.push({ userId: user.id, date })
    }
  }
  const statuses = await syncPairs(syncable)
  for (const pair of syncable) {
    const user = users.find((candidate) => candidate.id === pair.userId)
    const status = statuses.get(`${pair.userId}:${pair.date}`)
    if (user && status) rows.push(buildAddPreviewRow(user, status, today))
  }
  return rows
}

async function previewApprovals(
  actor: WorkStatusActor,
  targetIds: string[],
  users: UserSummary[],
  period: { start: string; end: string },
  teamLeadId: string | null,
  today: string,
): Promise<BulkBenchPreviewRow[]> {
  const requests: BenchRequest[] = await prisma.benchRequest.findMany({
    where: {
      userId: { in: targetIds },
      status: 'PENDING',
      date: {
        gte: new Date(`${period.start}T00:00:00.000Z`),
        lte: new Date(`${period.end}T00:00:00.000Z`),
      },
    },
    orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
  })
  const pairMap = new Map<string, { userId: string; date: string }>()
  requests.forEach((request) => {
    const date = request.date.toISOString().slice(0, 10)
    if (date <= today) pairMap.set(`${request.userId}:${date}`, { userId: request.userId, date })
  })
  const pairs = [...pairMap.values()]
  const statuses = await syncPairs(pairs)
  return requests.flatMap((request) => {
    const date = request.date.toISOString().slice(0, 10)
    const user = users.find((candidate) => candidate.id === request.userId)
    if (!user) return []
    if (date > today) {
      return [
        { ...unavailableRow(user, date, 'Future date'), key: request.id, requestId: request.id },
      ]
    }
    const status = statuses.get(`${request.userId}:${date}`)
    if (!status) return []
    const allowed = canReviewBenchRequest({
      actor,
      requesterId: request.userId,
      leadsRequester: teamLeadId === actor.userId,
    })
    return [buildApprovalPreviewRow(user, status, requestDto(request), allowed, today)]
  })
}

export async function previewBulkBench(
  actor: WorkStatusActor,
  input: BulkBenchPreviewInput,
): Promise<BulkBenchPreview> {
  const context = await resolveBulkBenchContext(actor, input)
  const today = companyDateString(new Date(), COMPANY_TZ_OFFSET_MINUTES)
  const rows =
    input.action === 'APPROVE'
      ? await previewApprovals(
          actor,
          context.targetIds,
          context.users,
          context.period,
          context.teamLeadId,
          today,
        )
      : await previewAdds(context.users, context.period.dates, today)
  rows.sort(
    (a, b) => a.date.localeCompare(b.date) || a.user.firstName.localeCompare(b.user.firstName),
  )
  return {
    action: input.action,
    periodStart: context.period.start,
    periodEnd: context.period.end,
    rows,
    totals: summarizeBulkBenchPreview(rows),
  }
}
