import { randomUUID } from 'node:crypto'
import { Prisma, type BenchRequest, type UserRole } from '@prisma/client'
import type { BulkBenchConfirmResult, BulkBenchRowResult } from '@agencyos/types'
import type { BulkBenchConfirmInput } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { COMPANY_TZ_OFFSET_MINUTES } from '../attendance/shift.service'
import {
  capacityFromSnapshot,
  type BulkBenchDailyConfirmRow,
  validateConfirmRow,
} from './work-status-bulk-confirm-state'
import { resolveBulkBenchContext } from './work-status-bulk-context'
import { companyDateString } from './work-status-bulk-period'
import { canReviewBenchRequest } from './work-status-permissions'
import { syncWorkDayStatus, WorkStatusError } from './work-status.service'

type Actor = { userId: string; role: UserRole }
type ConfirmRow = BulkBenchConfirmInput['rows'][number]
type DailyRow = BulkBenchDailyConfirmRow
type RequestRow = { requestId: string }

interface RowSnapshot {
  remainingHours: number
  overridden: boolean
}

function isDailyRow(row: ConfirmRow): row is DailyRow {
  return 'userId' in row
}

function dateFromStr(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`)
}

function dateStr(value: Date): string {
  return value.toISOString().slice(0, 10)
}

function decimal(value: unknown): number {
  return Number(value ?? 0)
}

function skipResult(
  userId: string,
  date: string,
  message: string,
  requestId?: string,
): BulkBenchRowResult {
  return { userId, date, requestId, outcome: 'SKIPPED', message }
}

function auditMetadata(
  operationId: string,
  input: BulkBenchConfirmInput,
  period: { start: string; end: string },
  userId: string,
) {
  return {
    operationId,
    action: input.action,
    period: input.period,
    periodStart: period.start,
    periodEnd: period.end,
    scope: input.scope,
    userId,
  }
}

async function currentCapacity(
  tx: Prisma.TransactionClient,
  status: {
    userId: string
    date: Date
    expectedHours: unknown
    approvedWorkHours: unknown
    approvedLeaveHours: unknown
    reviewStatus: string
  },
  ignoreRequestId?: string,
): Promise<RowSnapshot> {
  const [approved, pending] = await Promise.all([
    tx.benchRequest.aggregate({
      where: { userId: status.userId, date: status.date, status: 'APPROVED' },
      _sum: { hours: true },
    }),
    tx.benchRequest.aggregate({
      where: {
        userId: status.userId,
        date: status.date,
        status: 'PENDING',
        ...(ignoreRequestId ? { id: { not: ignoreRequestId } } : {}),
      },
      _sum: { hours: true },
    }),
  ])
  return {
    remainingHours: capacityFromSnapshot(
      {
        expectedHours: decimal(status.expectedHours),
        approvedWorkHours: decimal(status.approvedWorkHours),
        approvedLeaveHours: decimal(status.approvedLeaveHours),
        approvedBenchHours: decimal(approved._sum.hours),
      },
      decimal(pending._sum.hours),
    ),
    overridden: status.reviewStatus === 'OVERRIDDEN',
  }
}

async function processDailyRow(
  tx: Prisma.TransactionClient,
  actor: Actor,
  input: BulkBenchConfirmInput,
  row: DailyRow,
  operationId: string,
  period: { start: string; end: string },
  today: string,
): Promise<BulkBenchRowResult> {
  if (row.date > today) return skipResult(row.userId, row.date, 'Future date')
  const user = await tx.user.findUnique({
    where: { id: row.userId },
    select: { status: true, deletedAt: true },
  })
  if (!user || user.deletedAt || user.status !== 'ACTIVE') {
    return skipResult(row.userId, row.date, 'User is inactive')
  }
  const status = await tx.workDayStatus.findUnique({
    where: { userId_date: { userId: row.userId, date: dateFromStr(row.date) } },
    select: {
      id: true,
      userId: true,
      date: true,
      expectedHours: true,
      approvedWorkHours: true,
      approvedLeaveHours: true,
      reviewStatus: true,
    },
  })
  if (!status) return skipResult(row.userId, row.date, 'Work day is unavailable')
  if (decimal(status.expectedHours) <= 0) {
    return skipResult(row.userId, row.date, 'Non-working day')
  }
  if (decimal(status.approvedLeaveHours) >= decimal(status.expectedHours)) {
    return skipResult(row.userId, row.date, 'Full-day leave')
  }
  const snapshot = await currentCapacity(tx, status)
  const validation = validateConfirmRow(row, snapshot)
  if (!validation.valid) return skipResult(row.userId, row.date, validation.message)

  const approved = input.action === 'ADD'
  const request = await tx.benchRequest.create({
    data: {
      workDayStatusId: status.id,
      userId: row.userId,
      date: status.date,
      hours: row.hours,
      reason: input.reason!,
      note: input.note || null,
      status: approved ? 'APPROVED' : 'PENDING',
      reviewedById: approved ? actor.userId : null,
      reviewedAt: approved ? new Date() : null,
      reviewNote: approved ? 'Added through bulk bench management' : null,
    },
  })
  await tx.workDayAuditEvent.create({
    data: {
      workDayStatusId: status.id,
      actorUserId: actor.userId,
      type: approved ? 'BENCH_APPROVED' : 'BENCH_SUBMITTED',
      metadata: auditMetadata(operationId, input, period, row.userId),
    },
  })
  return {
    userId: row.userId,
    date: row.date,
    requestId: request.id,
    outcome: approved ? 'APPROVED' : 'CREATED',
  }
}

async function processApprovalRow(
  tx: Prisma.TransactionClient,
  actor: Actor,
  input: BulkBenchConfirmInput,
  row: RequestRow,
  operationId: string,
  period: { start: string; end: string },
  teamLeadId: string | null,
  today: string,
): Promise<BulkBenchRowResult> {
  const request = await tx.benchRequest.findUnique({
    where: { id: row.requestId },
    include: {
      user: { select: { status: true, deletedAt: true } },
      workDayStatus: {
        select: {
          id: true,
          userId: true,
          date: true,
          expectedHours: true,
          approvedWorkHours: true,
          approvedLeaveHours: true,
          reviewStatus: true,
        },
      },
    },
  })
  if (!request) throw new WorkStatusError('NOT_FOUND', 'Bench request not found')
  const date = dateStr(request.date)
  if (date > today) return skipResult(request.userId, date, 'Future date', request.id)
  if (request.user.deletedAt || request.user.status !== 'ACTIVE') {
    return skipResult(request.userId, date, 'User is inactive', request.id)
  }
  const canReview = canReviewBenchRequest({
    actor,
    requesterId: request.userId,
    leadsRequester: teamLeadId === actor.userId,
  })
  if (!canReview) {
    return skipResult(request.userId, date, 'You cannot approve your own bench request', request.id)
  }
  if (request.status !== 'PENDING') {
    return skipResult(request.userId, date, 'Bench request is no longer pending', request.id)
  }
  if (decimal(request.workDayStatus.expectedHours) <= 0) {
    return skipResult(request.userId, date, 'Non-working day', request.id)
  }
  if (
    decimal(request.workDayStatus.approvedLeaveHours) >=
    decimal(request.workDayStatus.expectedHours)
  ) {
    return skipResult(request.userId, date, 'Full-day leave', request.id)
  }
  const snapshot = await currentCapacity(tx, request.workDayStatus, request.id)
  const validation = validateConfirmRow(
    { userId: request.userId, date, hours: decimal(request.hours) },
    snapshot,
  )
  if (!validation.valid) {
    return skipResult(request.userId, date, validation.message, request.id)
  }
  await tx.benchRequest.update({
    where: { id: request.id },
    data: {
      status: 'APPROVED',
      reviewedById: actor.userId,
      reviewedAt: new Date(),
      reviewNote: input.note || null,
    },
  })
  await tx.workDayAuditEvent.create({
    data: {
      workDayStatusId: request.workDayStatusId,
      actorUserId: actor.userId,
      type: 'BENCH_APPROVED',
      metadata: auditMetadata(operationId, input, period, request.userId),
    },
  })
  return { userId: request.userId, date, requestId: request.id, outcome: 'APPROVED' }
}

async function runSerializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 120_000,
      })
    } catch (error) {
      const conflict =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034'
      if (!conflict) throw error
      if (attempt === 2) {
        throw new WorkStatusError('CONFLICT', 'Bench data changed; preview the period again')
      }
    }
  }
  throw new WorkStatusError('CONFLICT', 'Bench data changed; preview the period again')
}

async function syncAffected(results: BulkBenchRowResult[], operationId: string) {
  const pairs = [
    ...new Map(
      results
        .filter((result) => result.outcome !== 'SKIPPED')
        .map((result) => [`${result.userId}:${result.date}`, result]),
    ).values(),
  ]
  try {
    for (let index = 0; index < pairs.length; index += 10) {
      await Promise.all(
        pairs.slice(index, index + 10).map((pair) => syncWorkDayStatus(pair.userId, pair.date)),
      )
    }
  } catch (error) {
    logger.warn({ error, operationId }, 'Failed to refresh work status after bulk bench')
  }
}

async function syncUniquePairs(pairs: Array<{ userId: string; date: string | Date }>) {
  const unique = new Map<string, { userId: string; date: string | Date }>()
  pairs.forEach((pair) => {
    const date = typeof pair.date === 'string' ? pair.date : dateStr(pair.date)
    unique.set(`${pair.userId}:${date}`, pair)
  })
  const values = [...unique.values()]
  for (let index = 0; index < values.length; index += 10) {
    await Promise.all(
      values.slice(index, index + 10).map((pair) => syncWorkDayStatus(pair.userId, pair.date)),
    )
  }
}

export async function confirmBulkBench(
  actor: Actor,
  input: BulkBenchConfirmInput,
): Promise<BulkBenchConfirmResult> {
  const context = await resolveBulkBenchContext(actor, input)
  const today = companyDateString(new Date(), COMPANY_TZ_OFFSET_MINUTES)
  const dates = new Set(context.period.dates)

  if (input.action === 'APPROVE') {
    const requestIds = input.rows
      .filter((row): row is RequestRow => !isDailyRow(row))
      .map((row) => row.requestId)
    const requests: BenchRequest[] = await prisma.benchRequest.findMany({
      where: { id: { in: requestIds } },
    })
    if (requests.length !== requestIds.length) {
      throw new WorkStatusError('NOT_FOUND', 'Bench request not found')
    }
    requests.forEach((request) => {
      if (!context.targetIds.includes(request.userId)) {
        throw new WorkStatusError('FORBIDDEN', 'You cannot manage bench for this user')
      }
      if (!dates.has(dateStr(request.date))) {
        throw new WorkStatusError('VALIDATION', 'Bench request is outside the selected period')
      }
    })
    await syncUniquePairs(
      requests
        .filter((request) => dateStr(request.date) <= today)
        .map((request) => ({ userId: request.userId, date: request.date })),
    )
  } else {
    const rows = input.rows.filter(isDailyRow)
    rows.forEach((row) => {
      if (!context.targetIds.includes(row.userId)) {
        throw new WorkStatusError('FORBIDDEN', 'You cannot manage bench for this user')
      }
      if (!dates.has(row.date)) {
        throw new WorkStatusError('VALIDATION', 'Bench entry is outside the selected period')
      }
    })
    const activeIds = new Set(
      context.users.filter((user) => user.status === 'ACTIVE').map((user) => user.id),
    )
    await syncUniquePairs(
      rows
        .filter((row) => row.date <= today && activeIds.has(row.userId))
        .map((row) => ({ userId: row.userId, date: row.date })),
    )
  }

  const operationId = randomUUID()
  const results: BulkBenchRowResult[] = await runSerializable(async (tx) => {
    const processed: BulkBenchRowResult[] = []
    for (const row of input.rows) {
      const result = isDailyRow(row)
        ? await processDailyRow(tx, actor, input, row, operationId, context.period, today)
        : await processApprovalRow(
            tx,
            actor,
            input,
            row,
            operationId,
            context.period,
            context.teamLeadId,
            today,
          )
      processed.push(result)
    }
    return processed
  })
  await syncAffected(results, operationId)
  return {
    operationId,
    created: results.filter((result) => result.outcome === 'CREATED').length,
    approved: results.filter((result) => result.outcome === 'APPROVED').length,
    skipped: results.filter((result) => result.outcome === 'SKIPPED').length,
    results,
  }
}
