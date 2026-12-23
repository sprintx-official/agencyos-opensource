import type { UserRole } from '@prisma/client'
import type { WorkDayStatusDTO } from '@agencyos/types'
import type { AddBenchForMemberInput, ReviewWorkRequestInput } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { isTeamLeadOfUser } from '../../shared/lib/team-access'
import { formatBenchDuration, remainingBenchHours } from './work-status-capacity'
import { canReviewBenchRequest } from './work-status-permissions'
import { syncWorkDayStatus, WorkStatusError } from './work-status.service'

type BenchForMemberInput = Omit<AddBenchForMemberInput, 'userId'>

function dateFromStr(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

export async function addBenchForMember(
  actor: { userId: string; role: UserRole },
  userId: string,
  input: BenchForMemberInput,
): Promise<WorkDayStatusDTO> {
  const allowed =
    actor.role === 'OWNER' || actor.role === 'HR' || (await isTeamLeadOfUser(actor.userId, userId))
  if (!allowed) throw new WorkStatusError('FORBIDDEN', 'You cannot add bench for this user')

  const current = await syncWorkDayStatus(userId, input.date)
  if (current.reviewStatus === 'OVERRIDDEN') {
    throw new WorkStatusError('CONFLICT', 'This work day has already been overridden')
  }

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
      status: 'APPROVED',
      reviewedById: actor.userId,
      reviewedAt: new Date(),
      reviewNote: 'Added by team lead',
    },
  })
  await prisma.workDayAuditEvent.create({
    data: {
      workDayStatusId: current.id,
      actorUserId: actor.userId,
      type: 'BENCH_APPROVED',
      metadata: { source: 'TEAM_LEAD_ADDED', userId, hours: input.hours },
    },
  })
  return syncWorkDayStatus(userId, input.date)
}

export async function reviewBenchRequest(
  actor: { userId: string; role: UserRole },
  requestId: string,
  input: ReviewWorkRequestInput,
): Promise<WorkDayStatusDTO> {
  const request = await prisma.benchRequest.findUnique({ where: { id: requestId } })
  if (!request) throw new WorkStatusError('NOT_FOUND', 'Bench request not found')
  if (request.status !== 'PENDING') {
    throw new WorkStatusError('CONFLICT', 'Bench request is not pending')
  }
  const leadsRequester =
    actor.userId !== request.userId && (await isTeamLeadOfUser(actor.userId, request.userId))
  if (!canReviewBenchRequest({ actor, requesterId: request.userId, leadsRequester })) {
    const message =
      actor.userId === request.userId
        ? 'You cannot approve your own bench request'
        : 'You cannot review this bench request'
    throw new WorkStatusError('FORBIDDEN', message)
  }

  const status = input.decision === 'approve' ? 'APPROVED' : 'REJECTED'
  if (status === 'APPROVED') {
    const current = await syncWorkDayStatus(request.userId, request.date)
    const remaining = remainingBenchHours(current, { ignoreRequestId: request.id })
    const hours = Number(request.hours)
    if (remaining <= 0) {
      throw new WorkStatusError('VALIDATION', 'No remaining hours to mark bench')
    }
    if (hours > remaining) {
      throw new WorkStatusError(
        'VALIDATION',
        `Bench time cannot exceed ${formatBenchDuration(remaining)} remaining`,
      )
    }
  }
  await prisma.benchRequest.update({
    where: { id: requestId },
    data: {
      status,
      reviewedById: actor.userId,
      reviewedAt: new Date(),
      reviewNote: input.note || null,
    },
  })
  await prisma.workDayAuditEvent.create({
    data: {
      workDayStatusId: request.workDayStatusId,
      actorUserId: actor.userId,
      type: status === 'APPROVED' ? 'BENCH_APPROVED' : 'BENCH_REJECTED',
    },
  })
  return syncWorkDayStatus(request.userId, request.date)
}
