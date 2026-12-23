import type { DeliverableListRow, DeliverableStatus } from '@agencyos/types'

const STATUS_ORDER: Record<DeliverableStatus, number> = {
  PENDING: 0,
  IN_PROGRESS: 1,
  IN_REVIEW: 2,
  COMPLETED: 3,
  ON_HOLD: 4,
  CANCELLED: 5,
}

function parseMoney(v: string | null): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isNaN(n) ? null : n
}

const GETTERS: Record<string, (d: DeliverableListRow) => string | number | null> = {
  name: (d) => (d.name || '').toLowerCase(),
  status: (d) => STATUS_ORDER[d.status],
  assignee: (d) =>
    d.assignedTo ? `${d.assignedTo.firstName} ${d.assignedTo.lastName}`.toLowerCase() : null,
  internalDeadline: (d) => d.internalDeadline,
  realDeadline: (d) => d.realDeadline,
  budget: (d) => parseMoney(d.budget),
  hourlyRate: (d) => parseMoney(d.hourlyRate),
  revisionCount: (d) => d.revisionCount,
  startDate: (d) => d.startDate,
  endDate: (d) => d.endDate,
  orderAcceptedOn: (d) => d.orderAcceptedOn,
  actualDeliveredOn: (d) => d.actualDeliveredOn,
  createdAt: (d) => d.createdAt,
}

export const PROJECT_DELIVERABLE_DEFAULT_SORT = { by: 'relevance', order: 'asc' as const }

const RELEVANCE_GROUP: Record<DeliverableStatus, number> = {
  IN_PROGRESS: 0,
  IN_REVIEW: 0,
  PENDING: 1,
  ON_HOLD: 2,
  COMPLETED: 3,
  CANCELLED: 3,
}

function compareDates(a: string | null, b: string | null, newestFirst = false): number {
  const av = a ? Date.parse(a) : NaN
  const bv = b ? Date.parse(b) : NaN
  if (Number.isNaN(av) && Number.isNaN(bv)) return 0
  if (Number.isNaN(av)) return 1
  if (Number.isNaN(bv)) return -1
  return newestFirst ? bv - av : av - bv
}

function compareRelevance(a: DeliverableListRow, b: DeliverableListRow): number {
  const group = RELEVANCE_GROUP[a.status] - RELEVANCE_GROUP[b.status]
  if (group !== 0) return group

  const historical = RELEVANCE_GROUP[a.status] === 3
  const aDeadline = a.internalDeadline ?? a.realDeadline
  const bDeadline = b.internalDeadline ?? b.realDeadline
  const aDate = historical
    ? (a.completedAt ?? a.actualDeliveredOn ?? aDeadline ?? a.createdAt)
    : aDeadline
  const bDate = historical
    ? (b.completedAt ?? b.actualDeliveredOn ?? bDeadline ?? b.createdAt)
    : bDeadline

  return (
    compareDates(aDate, bDate, historical) ||
    compareDates(a.createdAt, b.createdAt, true) ||
    a.id.localeCompare(b.id)
  )
}

export function sortDeliverables(
  deliverables: DeliverableListRow[],
  by: string,
  order: 'asc' | 'desc',
): DeliverableListRow[] {
  if (by === 'relevance') return [...deliverables].sort(compareRelevance)
  const get = GETTERS[by] ?? GETTERS.realDeadline
  return [...deliverables].sort((a, b) => {
    const av = get(a)
    const bv = get(b)
    if (av === null && bv === null) return 0
    if (av === null) return 1
    if (bv === null) return -1
    if (av < bv) return order === 'asc' ? -1 : 1
    if (av > bv) return order === 'asc' ? 1 : -1
    return 0
  })
}
