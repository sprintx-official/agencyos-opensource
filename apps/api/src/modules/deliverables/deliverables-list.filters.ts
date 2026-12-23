import type { DeliverableFilterCondition } from '@agencyos/validation'
import { deliverableFilterListSchema } from '@agencyos/validation'

const TERMINAL_DELIVERABLE_STATUSES = ['COMPLETED', 'CANCELLED']

// Decode the `f` query param (base64url JSON) into a typed list of conditions.
// Returns [] for absent / malformed values so a bad URL never 500s the listing.
export function parseDeliverableFilters(raw: unknown): DeliverableFilterCondition[] {
  if (typeof raw !== 'string' || raw.length === 0) return []
  try {
    const standard = raw.replace(/-/g, '+').replace(/_/g, '/')
    const json = Buffer.from(standard, 'base64').toString('utf8')
    const parsed = JSON.parse(json)
    const result = deliverableFilterListSchema.safeParse(parsed)
    return result.success ? result.data : []
  } catch {
    return []
  }
}

function asArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string')
  if (typeof value === 'string' && value.length > 0) return [value]
  return []
}

function toDate(value: unknown): Date | null {
  if (typeof value !== 'string' || value.length === 0) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

function dateRangeBounds(value: unknown): { from: Date | null; to: Date | null } {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const v = value as { from?: unknown; to?: unknown }
    return { from: toDate(v.from), to: toDate(v.to) }
  }
  return { from: null, to: null }
}

function numberRangeBounds(value: unknown): { from: number | null; to: number | null } {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const v = value as { from?: unknown; to?: unknown }
    return {
      from: typeof v.from === 'number' && Number.isFinite(v.from) ? v.from : null,
      to: typeof v.to === 'number' && Number.isFinite(v.to) ? v.to : null,
    }
  }
  return { from: null, to: null }
}

function dateOnlyRange(value: unknown): { gte: Date; lte: Date } | null {
  const d = toDate(value)
  if (!d) return null
  const start = new Date(d)
  start.setUTCHours(0, 0, 0, 0)
  const end = new Date(d)
  end.setUTCHours(23, 59, 59, 999)
  return { gte: start, lte: end }
}

interface BuildContext {
  currentUserId: string
  includeFinancials: boolean
}

const FINANCIAL_FILTER_FIELDS = new Set([
  'budget',
  'salesChannel',
  'bookingMonth',
  'orderAcceptedOn',
  'actualDeliveredOn',
])

const DATE_FIELDS = [
  'internalDeadline',
  'realDeadline',
  'startDate',
  'actualDeliveredOn',
  'orderAcceptedOn',
  'createdAt',
  'bookingMonth',
] as const

export function conditionToWhere(
  c: DeliverableFilterCondition,
  ctx: BuildContext,
): Record<string, unknown> | null {
  switch (c.field) {
    case 'status':
    case 'billingType':
    case 'orderType': {
      const col = c.field
      const arr = asArray(c.value)
      if (c.op === 'is' && typeof c.value === 'string') return { [col]: c.value }
      if (arr.length === 0) return null
      if (c.op === 'is_any_of') return { [col]: { in: arr } }
      if (c.op === 'is_not') return { [col]: { notIn: arr } }
      return null
    }

    case 'project': {
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is' && arr.length === 1) return { projectId: arr[0] }
      if (c.op === 'is_any_of') return { projectId: { in: arr } }
      if (c.op === 'is_not') return { projectId: { notIn: arr } }
      return null
    }

    case 'account': {
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is' && arr.length === 1) return { project: { accountId: arr[0] } }
      if (c.op === 'is_any_of') return { project: { accountId: { in: arr } } }
      if (c.op === 'is_not') return { project: { accountId: { notIn: arr } } }
      return null
    }

    case 'assignee': {
      if (c.op === 'is_empty') return { assignedToId: null }
      if (c.op === 'is_not_empty') return { assignedToId: { not: null } }
      const ids = asArray(c.value).map((v) => (v === 'me' ? ctx.currentUserId : v))
      if (ids.length === 0) return null
      if (c.op === 'is' && ids.length === 1) return { assignedToId: ids[0] }
      if (c.op === 'is_any_of') return { assignedToId: { in: ids } }
      if (c.op === 'is_not') return { assignedToId: { notIn: ids } }
      return null
    }

    case 'salesChannel': {
      if (c.op === 'is_empty') return { salesChannelId: null }
      if (c.op === 'is_not_empty') return { salesChannelId: { not: null } }
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is' && arr.length === 1) return { salesChannelId: arr[0] }
      if (c.op === 'is_any_of') return { salesChannelId: { in: arr } }
      if (c.op === 'is_not') return { salesChannelId: { notIn: arr } }
      return null
    }

    case 'budget': {
      if (c.op === 'is_empty') return { budget: null }
      if (c.op === 'is_not_empty') return { budget: { not: null } }
      if (c.op === 'between') {
        const { from, to } = numberRangeBounds(c.value)
        if (from == null || to == null) return null
        return { budget: { gte: from, lte: to } }
      }
      if (typeof c.value !== 'number' || !Number.isFinite(c.value)) return null
      if (c.op === 'eq') return { budget: c.value }
      if (c.op === 'neq') return { budget: { not: c.value } }
      if (c.op === 'gt') return { budget: { gt: c.value } }
      if (c.op === 'lt') return { budget: { lt: c.value } }
      return null
    }

    case 'internalDeadline':
    case 'realDeadline':
    case 'startDate':
    case 'actualDeliveredOn':
    case 'orderAcceptedOn':
    case 'createdAt':
    case 'bookingMonth': {
      if (!DATE_FIELDS.includes(c.field)) return null
      const col = c.field
      if (c.op === 'is_empty') return { [col]: null }
      if (c.op === 'is_not_empty') return { [col]: { not: null } }
      if (c.op === 'on') {
        const range = dateOnlyRange(c.value)
        return range ? { [col]: range } : null
      }
      if (c.op === 'before') {
        const d = toDate(c.value)
        return d ? { [col]: { lt: d } } : null
      }
      if (c.op === 'after') {
        const d = toDate(c.value)
        return d ? { [col]: { gt: d } } : null
      }
      if (c.op === 'between') {
        const { from, to } = dateRangeBounds(c.value)
        if (!from || !to) return null
        return { [col]: { gte: from, lte: to } }
      }
      return null
    }

    case 'hasAssignee':
      if (c.op === 'is_true') return { assignedToId: { not: null } }
      if (c.op === 'is_false') return { assignedToId: null }
      return null

    case 'isOverdue':
      if (c.op === 'is_true')
        return {
          AND: [
            { internalDeadline: { lt: new Date() } },
            { status: { notIn: TERMINAL_DELIVERABLE_STATUSES } },
          ],
        }
      if (c.op === 'is_false')
        return {
          OR: [
            { internalDeadline: null },
            { internalDeadline: { gte: new Date() } },
            { status: { in: TERMINAL_DELIVERABLE_STATUSES } },
          ],
        }
      return null

    default:
      return null
  }
}

export function conditionsToWhere(
  conditions: DeliverableFilterCondition[],
  ctx: BuildContext,
): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  for (const c of conditions) {
    if (!ctx.includeFinancials && FINANCIAL_FILTER_FIELDS.has(c.field)) continue
    const w = conditionToWhere(c, ctx)
    if (w) out.push(w)
  }
  return out
}
