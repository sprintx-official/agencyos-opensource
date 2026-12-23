import type { Prisma } from '@prisma/client'
import {
  POLICY_KEYS,
  resolvePolicy,
  type Policy,
  type PolicyUpdateInput,
} from '@agencyos/validation'
import { LEAVE_TYPES, type PolicyDTO, type PolicyHistoryDTO } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { badRequest, notFound } from '../../shared/lib/http-error'
import {
  basePolicy,
  companyParts,
  currentPolicy,
  loadPolicy,
  toPolicyVersion,
} from '../../shared/lib/policy'

const today = () => companyParts(new Date()).date

export function getPolicy(): PolicyDTO<Policy> {
  return { values: currentPolicy(), defaults: basePolicy(), today: today() }
}

const person = { select: { firstName: true, lastName: true } } as const
const fullName = (user: { firstName: string; lastName: string }) =>
  `${user.firstName} ${user.lastName}`

export async function listPolicyHistory(): Promise<PolicyHistoryDTO[]> {
  const rows = await prisma.policyVersion.findMany({
    include: { createdBy: person, cancelledBy: person },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })
  const now = today()
  return rows.map((row: (typeof rows)[number]) => {
    const previous = row.previous as Record<string, unknown>
    const effectiveFrom = row.effectiveFrom.toISOString().slice(0, 10)
    return {
      id: row.id,
      effectiveFrom,
      createdAt: row.createdAt.toISOString(),
      createdByName: fullName(row.createdBy),
      cancelledAt: row.cancelledAt?.toISOString() ?? null,
      cancelledByName: row.cancelledBy ? fullName(row.cancelledBy) : null,
      cancellable: !row.cancelledAt && effectiveFrom > now,
      changes: Object.entries(row.changes as Record<string, unknown>).map(([key, to]) => ({
        key,
        from: previous[key],
        to,
      })),
    }
  })
}

// Day and type lists are sets: store them in one order so reordering never reads as a change.
function canonical(value: Policy[keyof Policy]) {
  if (!Array.isArray(value)) return value
  const items: readonly (string | number)[] = value
  return typeof items[0] === 'number'
    ? [...items].sort()
    : LEAVE_TYPES.filter((type) => items.includes(type))
}

export async function updatePolicy(
  actorId: string,
  input: PolicyUpdateInput,
): Promise<PolicyDTO<Policy>> {
  const now = today()
  const effectiveFrom = input.effectiveFrom ?? now
  if (effectiveFrom < now) {
    throw badRequest('PAST_EFFECTIVE_DATE', 'Changes can start today or later, not in the past')
  }

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext('policy_versions'))`
    const rows = await tx.policyVersion.findMany({
      where: { cancelledAt: null },
      orderBy: [{ effectiveFrom: 'asc' }, { createdAt: 'asc' }],
    })
    const before = resolvePolicy(basePolicy(), rows.map(toPolicyVersion), effectiveFrom)

    const changes: Record<string, unknown> = {}
    const previous: Record<string, unknown> = {}
    for (const key of POLICY_KEYS) {
      const requested = input.changes[key]
      if (requested === undefined) continue
      const next = canonical(requested)
      if (JSON.stringify(next) === JSON.stringify(canonical(before[key]))) continue
      changes[key] = next
      previous[key] = before[key]
    }
    if (Object.keys(changes).length === 0) {
      throw badRequest('NO_CHANGES', 'Nothing to change')
    }
    const after = { ...before, ...changes } as Policy
    if (after.defaultShiftEnd <= after.defaultShiftStart) {
      throw badRequest('INVALID_SHIFT_HOURS', 'The default shift must end after it starts')
    }

    await tx.policyVersion.create({
      data: {
        effectiveFrom: new Date(`${effectiveFrom}T00:00:00.000Z`),
        changes: changes as Prisma.InputJsonValue,
        previous: previous as Prisma.InputJsonValue,
        createdById: actorId,
      },
    })
  })
  await loadPolicy()
  return getPolicy()
}

export async function cancelScheduledChange(actorId: string, id: string): Promise<void> {
  // Only changes that have not started: anything already in force is part of the record.
  const { count } = await prisma.policyVersion.updateMany({
    where: { id, cancelledAt: null, effectiveFrom: { gt: new Date(`${today()}T00:00:00.000Z`) } },
    data: { cancelledAt: new Date(), cancelledById: actorId },
  })
  if (count === 0) throw notFound('No scheduled change to cancel')
  await loadPolicy()
}
