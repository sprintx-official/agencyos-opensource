import type { BulkBenchAction, BulkBenchPreview, BulkBenchPreviewRow } from '@agencyos/types'
import { setBulkBenchRowHours, type BulkBenchSelection } from '../bulk-bench-state'
import {
  decimalHoursToParts,
  DurationFields,
  durationPartsToHours,
  formatDuration,
} from './duration-fields'

interface BulkBenchManageFooterProps {
  action: BulkBenchAction
  preview: BulkBenchPreview | null
  selection: BulkBenchSelection
  activeRow: BulkBenchPreviewRow | null
  summary: { people: number; rows: number; hours: number }
  isFetching: boolean
  onSelectionChange: (selection: BulkBenchSelection) => void
  onCancel: () => void
  onReview: () => void
}

export function BulkBenchManageFooter({
  action,
  preview,
  selection,
  activeRow,
  summary,
  isFetching,
  onSelectionChange,
  onCancel,
  onReview,
}: BulkBenchManageFooterProps) {
  const peopleLabel = summary.people === 1 ? 'person' : 'people'
  const rowLabel =
    action === 'APPROVE'
      ? summary.rows === 1
        ? 'request'
        : 'requests'
      : summary.rows === 1
        ? 'day'
        : 'days'

  return (
    <>
      <div className="mr-auto">
        <p className="text-sm font-medium text-ink">
          {summary.people} {peopleLabel} · {summary.rows} {rowLabel} ·{' '}
          {formatDuration(summary.hours)}
        </p>
        <p className="text-[11px] text-muted">
          {preview?.totals.eligibleRows ?? 0} eligible · {preview?.totals.skippedRows ?? 0}{' '}
          unavailable
        </p>
      </div>
      {activeRow && (
        <div className="w-48">
          <DurationFields
            value={decimalHoursToParts(
              selection.hoursByKey[activeRow.key] ?? activeRow.proposedHours,
            )}
            maxHours={activeRow.remainingHours}
            onChange={(parts) =>
              onSelectionChange(
                setBulkBenchRowHours(
                  selection,
                  activeRow.key,
                  durationPartsToHours(parts),
                  preview?.rows ?? [],
                ),
              )
            }
          />
        </div>
      )}
      <button type="button" onClick={onCancel} className="text-sm text-muted hover:text-ink">
        Cancel
      </button>
      <button
        type="button"
        disabled={summary.rows === 0 || isFetching}
        onClick={onReview}
        className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
      >
        Review {summary.rows} selected
      </button>
    </>
  )
}
