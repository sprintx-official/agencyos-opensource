import { LateBadge } from './late-badge'
import { STATUS_LABEL, STATUS_TONE, dateLabel, fmtHours, timeLabel } from './my-attendance-helpers'
import type { AttendanceRecordDTO } from '../types'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'

export function StatusBadge({ record }: { record: AttendanceRecordDTO }) {
  return (
    <span>
      <span
        className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${STATUS_TONE[record.status]}`}
      >
        {STATUS_LABEL[record.status]}
      </span>
      {record.leaveReason && (
        <span className="ml-2 text-xs text-muted">{LEAVE_TYPE_LABELS[record.leaveReason]}</span>
      )}
    </span>
  )
}

interface RecordsTableProps {
  records: AttendanceRecordDTO[]
  emptyMessage: string
}

export function RecordsTable({ records, emptyMessage }: RecordsTableProps) {
  return (
    <div className="bg-white border border-border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left bg-surface">
              <th className="py-2 px-4 font-medium text-muted">Date</th>
              <th className="py-2 px-4 font-medium text-muted">Status</th>
              <th className="py-2 px-4 font-medium text-muted">Check-in</th>
              <th className="py-2 px-4 font-medium text-muted">Check-out</th>
              <th className="py-2 px-4 font-medium text-muted">Late</th>
              <th className="py-2 px-4 font-medium text-muted text-right">Hours</th>
              <th className="py-2 px-4 font-medium text-muted">Notes</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 px-4 text-center text-muted">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-b-0">
                  <td className="py-2 px-4 text-ink tabular-nums">{dateLabel(r.date)}</td>
                  <td className="py-2 px-4">
                    <StatusBadge record={r} />
                  </td>
                  <td className="py-2 px-4 text-muted tabular-nums">{timeLabel(r.checkedInAt)}</td>
                  <td className="py-2 px-4 text-muted tabular-nums">{timeLabel(r.checkedOutAt)}</td>
                  <td className="py-2 px-4">
                    {r.isLate ? (
                      <LateBadge
                        record={{
                          expectedStart: r.expectedStart,
                          isLate: r.isLate,
                          lateMinutes: r.lateMinutes,
                        }}
                      />
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="py-2 px-4 text-right tabular-nums text-ink">
                    {fmtHours(r.totals.netMs)}
                  </td>
                  <td className="py-2 px-4 text-muted text-xs">{r.leaveNote || r.note || ''}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function PeriodNav({
  label,
  onPrev,
  onNext,
}: {
  label: string
  onPrev: () => void
  onNext: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onPrev}
        className="text-muted hover:text-ink text-xs px-2 py-1 rounded hover:bg-warm cursor-pointer"
      >
        &larr; Prev
      </button>
      <span className="text-xs text-muted min-w-44 text-center">{label}</span>
      <button
        type="button"
        onClick={onNext}
        className="text-muted hover:text-ink text-xs px-2 py-1 rounded hover:bg-warm cursor-pointer"
      >
        Next &rarr;
      </button>
    </div>
  )
}

export function LoadingSpinner() {
  return (
    <div className="p-8 flex items-center justify-center">
      <div className="w-5 h-5 border-2 border-ink/20 border-t-ink rounded-full animate-spin" />
    </div>
  )
}
