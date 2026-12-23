import type {
  BulkBenchAction,
  BulkBenchPeriod,
  BulkBenchPreview,
  BulkBenchPreviewRow,
  UserSummary,
  UserRole,
} from '@agencyos/types'

export interface BulkBenchSelection {
  selectedKeys: string[]
  hoursByKey: Record<string, number>
  activeKey: string | null
}

export interface BulkBenchTableCell {
  date: string
  rows: BulkBenchPreviewRow[]
}

interface BulkBenchTableRow {
  user: UserSummary
  cells: BulkBenchTableCell[]
}

function roundHours(value: number): number {
  return Math.round(value * 100) / 100
}

export function bulkBenchActionsForRole(
  role: UserRole,
  isTeamLeadEntry: boolean,
): BulkBenchAction[] {
  if (isTeamLeadEntry) return ['DECLARE_SELF', 'ADD', 'APPROVE']
  if (role === 'HR' || role === 'OWNER') return ['ADD', 'APPROVE']
  return []
}

export function canReviewBenchRow(reviewerId: string | undefined, requesterId: string): boolean {
  return Boolean(reviewerId) && reviewerId !== requesterId
}

export function toggleBulkBenchCell(
  state: BulkBenchSelection,
  rows: BulkBenchPreviewRow[],
  action: BulkBenchAction,
): BulkBenchSelection {
  const selectable = rows.filter(
    (row) => row.eligible && (action === 'APPROVE' ? Boolean(row.requestId) : !row.requestId),
  )
  if (selectable.length === 0) return state
  const keys = selectable.map((row) => row.key)
  const selected = keys.every((key) => state.selectedKeys.includes(key))
  const selectedKeys = selected
    ? state.selectedKeys.filter((key) => !keys.includes(key))
    : [...state.selectedKeys, ...keys.filter((key) => !state.selectedKeys.includes(key))]
  return {
    ...state,
    selectedKeys,
    activeKey:
      action === 'APPROVE'
        ? null
        : selected
          ? keys.includes(state.activeKey ?? '')
            ? null
            : state.activeKey
          : selectable[0].key,
  }
}

export function setBulkBenchRowHours(
  state: BulkBenchSelection,
  key: string,
  hours: number,
  rows: BulkBenchPreviewRow[],
): BulkBenchSelection {
  const row = rows.find((candidate) => candidate.key === key)
  if (!row || row.requestId) return state
  const nextHours = roundHours(Math.max(0, Math.min(hours, row.remainingHours)))
  return { ...state, hoursByKey: { ...state.hoursByKey, [key]: nextHours } }
}

export function summarizeBulkBenchSelection(
  state: BulkBenchSelection,
  rows: BulkBenchPreviewRow[],
): { people: number; rows: number; hours: number } {
  const selected = rows.filter(
    (row) =>
      state.selectedKeys.includes(row.key) && (state.hoursByKey[row.key] ?? row.proposedHours) > 0,
  )
  return {
    people: new Set(selected.map((row) => row.user.id)).size,
    rows: selected.length,
    hours: roundHours(
      selected.reduce((total, row) => total + (state.hoursByKey[row.key] ?? row.proposedHours), 0),
    ),
  }
}

export function summarizeBulkBenchPerson(
  userId: string,
  state: BulkBenchSelection,
  rows: BulkBenchPreviewRow[],
): { rows: number; hours: number } {
  const summary = summarizeBulkBenchSelection(
    state,
    rows.filter((row) => row.user.id === userId),
  )
  return { rows: summary.rows, hours: summary.hours }
}

function inclusiveDates(start: string, end: string): string[] {
  const dates: string[] = []
  const cursor = new Date(`${start}T00:00:00.000Z`)
  const last = new Date(`${end}T00:00:00.000Z`)
  while (cursor <= last) {
    dates.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return dates
}

export function shiftBulkBenchAnchor(
  date: string,
  period: BulkBenchPeriod,
  amount: number,
): string {
  const [year, month, day] = date.split('-').map(Number)
  if (period === 'WEEK') {
    const shifted = new Date(Date.UTC(year, month - 1, day + amount * 7))
    return shifted.toISOString().slice(0, 10)
  }
  const target = new Date(Date.UTC(year, month - 1 + amount, 1))
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate()
  target.setUTCDate(Math.min(day, lastDay))
  return target.toISOString().slice(0, 10)
}

export function buildBulkBenchTable(preview: BulkBenchPreview): {
  dates: string[]
  rows: BulkBenchTableRow[]
} {
  const dates = inclusiveDates(preview.periodStart, preview.periodEnd)
  const users = new Map<string, UserSummary>()
  const rowsByUser = new Map<string, Map<string, BulkBenchPreviewRow[]>>()
  preview.rows.forEach((row) => {
    users.set(row.user.id, row.user)
    const byDate = rowsByUser.get(row.user.id) ?? new Map<string, BulkBenchPreviewRow[]>()
    byDate.set(row.date, [...(byDate.get(row.date) ?? []), row])
    rowsByUser.set(row.user.id, byDate)
  })
  return {
    dates,
    rows: [...users.values()].map((user) => ({
      user,
      cells: dates.map((date) => ({
        date,
        rows: rowsByUser.get(user.id)?.get(date) ?? [],
      })),
    })),
  }
}

export function reconcileBulkBenchSelection(
  state: BulkBenchSelection,
  preview: BulkBenchPreview,
): BulkBenchSelection {
  const eligible = preview.rows.filter((row) => row.eligible)
  const eligibleKeys = new Set(eligible.map((row) => row.key))
  const selectedKeys = state.selectedKeys.filter((key) => eligibleKeys.has(key))
  const hoursByKey = Object.fromEntries(
    eligible.map((row) => {
      const current = state.hoursByKey[row.key] ?? row.proposedHours
      return [row.key, roundHours(Math.max(0, Math.min(current, row.remainingHours)))]
    }),
  )
  return {
    selectedKeys,
    hoursByKey,
    activeKey:
      preview.action === 'APPROVE'
        ? null
        : state.activeKey && selectedKeys.includes(state.activeKey)
          ? state.activeKey
          : (selectedKeys[0] ?? null),
  }
}

export function buildBulkBenchConfirmRows(
  action: BulkBenchAction,
  state: BulkBenchSelection,
  rows: BulkBenchPreviewRow[],
): Array<{ userId: string; date: string; hours: number } | { requestId: string }> {
  const result: Array<{ userId: string; date: string; hours: number } | { requestId: string }> = []
  rows.forEach((row) => {
    if (!row.eligible || !state.selectedKeys.includes(row.key)) return
    if (action === 'APPROVE') {
      if (row.requestId) result.push({ requestId: row.requestId })
      return
    }
    const hours = state.hoursByKey[row.key] ?? row.proposedHours
    if (hours > 0) {
      result.push({ userId: row.user.id, date: row.date, hours: roundHours(hours) })
    }
  })
  return result
}
