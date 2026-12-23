import type { BlockerInfo, BlockerStatus } from '@agencyos/types'

// Workflow order, not alphabetical
const STATUS_ORDER: Record<BlockerStatus, number> = {
  PENDING: 0,
  IN_PROGRESS: 1,
  RESOLVED: 2,
}

const GETTERS: Record<string, (b: BlockerInfo) => string | number | null> = {
  title: (b) => (b.title?.trim() || b.description?.trim() || '').toLowerCase(),
  status: (b) => STATUS_ORDER[b.status],
  blockerFrom: (b) => b.blockerFrom?.toLowerCase() ?? null,
  project: (b) => b.project?.name.toLowerCase() ?? null,
  account: (b) => b.account?.name.toLowerCase() ?? null,
  dueDate: (b) => b.dueDate,
  assignee: (b) =>
    b.assignedTo ? `${b.assignedTo.firstName} ${b.assignedTo.lastName}`.toLowerCase() : null,
  createdAt: (b) => b.createdAt,
}

export const BLOCKER_DEFAULT_SORT = { by: 'dueDate', order: 'asc' as const }

export function sortBlockers(
  blockers: BlockerInfo[],
  by: string,
  order: 'asc' | 'desc',
): BlockerInfo[] {
  const get = GETTERS[by] ?? GETTERS.dueDate
  return [...blockers].sort((a, b) => {
    const av = get(a)
    const bv = get(b)
    // Nulls always sink to the bottom regardless of direction
    if (av === null && bv === null) return 0
    if (av === null) return 1
    if (bv === null) return -1
    if (av < bv) return order === 'asc' ? -1 : 1
    if (av > bv) return order === 'asc' ? 1 : -1
    return 0
  })
}
