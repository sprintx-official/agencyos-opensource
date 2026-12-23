import type { LeaveRequest, Prisma } from '@prisma/client'
import type { LeaveChangeDTO, LeaveDetailsDTO } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { LeaveError } from './leaves.service'
import { leaveRequestInclude, toRequestDTO } from './leaves.dto'

const fields = [
  'type',
  'kind',
  'half',
  'startDate',
  'endDate',
  'shortStart',
  'shortEnd',
  'totalDays',
  'isUnpaid',
  'reason',
  'status',
  'approverId',
  'decidedAt',
  'decisionNote',
  'managerApprovedById',
  'managerApprovedAt',
  'managerDecisionNote',
] as const

type Snapshot = Partial<Record<(typeof fields)[number], unknown>>
function value(field: string, input: unknown): string | number | boolean | null {
  if (input == null) return null
  if (input instanceof Date)
    return field.endsWith('Date') ? input.toISOString().slice(0, 10) : input.toISOString()
  if (field === 'totalDays') return Number(input)
  if (typeof input === 'boolean' || typeof input === 'number') return input
  return String(input)
}

export function leaveChanges(before: Snapshot, after: Snapshot): LeaveChangeDTO[] {
  return fields.flatMap((field) => {
    const oldValue = value(field, before[field])
    const newValue = value(field, after[field])
    return oldValue === newValue ? [] : [{ field, before: oldValue, after: newValue }]
  })
}

export async function recordLeaveChange(
  tx: Prisma.TransactionClient,
  actorId: string,
  before: LeaveRequest,
  after: LeaveRequest,
  description: string,
): Promise<void> {
  await tx.activityLog.create({
    data: {
      userId: actorId,
      action: 'UPDATED',
      entityType: 'USER',
      entityId: after.userId,
      description,
      metadata: { kind: 'leave', requestId: after.id, changes: leaveChanges(before, after) },
    },
  })
}

export async function getLeaveDetails(requestId: string): Promise<LeaveDetailsDTO> {
  const request = await prisma.leaveRequest.findUnique({
    where: { id: requestId },
    include: leaveRequestInclude,
  })
  if (!request) throw new LeaveError('NOT_FOUND', 'Request not found')
  const logs: Prisma.ActivityLogGetPayload<{
    include: { user: { select: { firstName: true; lastName: true } } }
  }>[] = await prisma.activityLog.findMany({
    where: {
      entityType: 'USER',
      entityId: request.userId,
      AND: [
        { metadata: { path: ['kind'], equals: 'leave' } },
        { metadata: { path: ['requestId'], equals: requestId } },
      ],
    },
    include: { user: { select: { firstName: true, lastName: true } } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  })
  const history = logs.map((log) => {
    const metadata = log.metadata as Record<string, Prisma.JsonValue>
    const changes = Array.isArray(metadata.changes)
      ? metadata.changes
          .filter(
            (change): change is Prisma.JsonObject =>
              change !== null &&
              typeof change === 'object' &&
              !Array.isArray(change) &&
              typeof change.field === 'string',
          )
          .map((change) => ({
            field: String(change.field),
            before: value(String(change.field), change.before),
            after: value(String(change.field), change.after),
          }))
      : null
    return {
      action: log.action,
      id: log.id,
      actorId: log.userId,
      actorName: log.user ? `${log.user.firstName} ${log.user.lastName}` : null,
      createdAt: log.createdAt.toISOString(),
      description: log.description,
      changes,
    }
  })
  const actorIds = [
    ...new Set(
      history.flatMap((entry) =>
        (entry.changes ?? []).flatMap((change) =>
          change.field === 'approverId' || change.field === 'managerApprovedById'
            ? [change.before, change.after].filter((id): id is string => typeof id === 'string')
            : [],
        ),
      ),
    ),
  ]
  const actors: { id: string; firstName: string; lastName: string }[] = actorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, firstName: true, lastName: true },
      })
    : []
  return {
    request: toRequestDTO(request),
    history,
    actorNames: Object.fromEntries(
      actors.map((actor) => [actor.id, `${actor.firstName} ${actor.lastName}`]),
    ),
  }
}
