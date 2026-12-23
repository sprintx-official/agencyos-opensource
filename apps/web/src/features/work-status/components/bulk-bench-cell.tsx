import type { BulkBenchAction } from '@agencyos/types'
import type { BulkBenchSelection, BulkBenchTableCell } from '../bulk-bench-state'
import { formatDuration } from './duration-fields'

interface BulkBenchCellProps {
  action: BulkBenchAction
  cell: BulkBenchTableCell
  personName: string
  selection: BulkBenchSelection
  onToggle: () => void
}

function compactReason(reason: string | null): string {
  if (!reason) return ''
  return reason
    .toLowerCase()
    .split('_')
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(' ')
}

export function BulkBenchCell({
  action,
  cell,
  personName,
  selection,
  onToggle,
}: BulkBenchCellProps) {
  if (cell.rows.length === 0) {
    return (
      <td className="border-l border-border/50 p-1 align-top">
        <div className="grid min-h-14 place-items-center rounded-md text-sm text-muted/25">·</div>
      </td>
    )
  }

  const selectable = cell.rows.filter(
    (row) => row.eligible && (action === 'APPROVE' ? Boolean(row.requestId) : !row.requestId),
  )
  const selected =
    selectable.length > 0 && selectable.every((row) => selection.selectedKeys.includes(row.key))
  const row = selectable[0] ?? cell.rows[0]

  if (selectable.length === 0) {
    const message = cell.rows.map((item) => item.skipReason).find(Boolean) ?? 'Unavailable'
    return (
      <td className="border-l border-border/50 bg-warm/25 p-1 align-top">
        <div
          title={message}
          className="flex min-h-14 flex-col items-center justify-center rounded-md px-2 text-center"
        >
          <span className="text-sm font-semibold text-muted/30">—</span>
          <span className="line-clamp-2 text-[9px] leading-tight text-tag-red-text">{message}</span>
        </div>
      </td>
    )
  }

  const requestHours = selectable.reduce((sum, item) => sum + item.proposedHours, 0)
  const selectedHours = selectable.reduce(
    (sum, item) => sum + (selection.hoursByKey[item.key] ?? item.proposedHours),
    0,
  )
  const hours = action === 'APPROVE' ? requestHours : selectedHours
  const requestLabel =
    selectable.length === 1 ? compactReason(selectable[0].reason) : `${selectable.length} requests`
  const detail =
    action === 'APPROVE' ? requestLabel : `${formatDuration(row.remainingHours)} available`
  const selectionLabel =
    action === 'APPROVE'
      ? `${selectable.length} bench request${selectable.length === 1 ? '' : 's'} totaling ${formatDuration(hours)}`
      : `${formatDuration(hours)} bench time`
  const tone = selected
    ? action === 'APPROVE'
      ? 'bg-emerald-500/15 ring-1 ring-emerald-600/40'
      : 'bg-amber-500/15 ring-1 ring-amber-600/40'
    : 'hover:bg-warm/70 hover:ring-1 hover:ring-ink/20'

  return (
    <td className="border-l border-border/50 p-1 align-top">
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`${selected ? 'Clear' : 'Select'} ${selectionLabel} for ${personName} on ${cell.date}`}
        title={row.note ? `${detail} · ${row.note}` : detail}
        onClick={onToggle}
        className={`min-h-14 w-full rounded-md px-2 py-1.5 text-left transition ${tone}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[14px] font-semibold tabular-nums text-ink">
            {formatDuration(hours)}
          </span>
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              selected
                ? action === 'APPROVE'
                  ? 'bg-emerald-600'
                  : 'bg-amber-600'
                : 'bg-transparent ring-1 ring-border'
            }`}
          />
        </div>
        <p className="mt-0.5 truncate text-[10px] leading-none text-muted">{detail}</p>
        <div className="mt-1 flex min-h-3 items-center gap-1.5 text-[9px] tabular-nums text-muted/80">
          {row.approvedWorkHours > 0 && <span>{formatDuration(row.approvedWorkHours)}w</span>}
          {row.approvedBenchHours > 0 && (
            <span className="text-amber-600">{formatDuration(row.approvedBenchHours)}b</span>
          )}
          {row.pendingBenchHours > 0 && action !== 'APPROVE' && (
            <span className="text-blue-600">{formatDuration(row.pendingBenchHours)}p</span>
          )}
        </div>
      </button>
    </td>
  )
}
