import { useState } from 'react'
import { toast } from 'sonner'
import { useCancelLeave, useMyLeaveRequests } from '../api'
import type { LeaveStatus } from '../types'
import { KIND_LABEL, STATUS_LABEL, STATUS_TONE, dateRangeLabel } from './leaves-helpers'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'

const FILTERS: { id: LeaveStatus | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'REJECTED', label: 'Rejected' },
]

export function MyRequestsTable() {
  const [filter, setFilter] = useState<LeaveStatus | 'ALL'>('ALL')
  const { data, isLoading } = useMyLeaveRequests(filter === 'ALL' ? undefined : filter)
  const cancel = useCancelLeave()

  async function handleCancel(id: string) {
    try {
      await cancel.mutateAsync(id)
      toast.success('Request cancelled')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cancel failed')
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <h2 className="text-sm font-medium text-ink">My requests</h2>
        <div className="inline-flex gap-0.5 rounded-lg bg-warm p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition cursor-pointer ${filter === f.id ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left bg-surface">
                <th className="py-2 px-4 font-medium text-muted">Type</th>
                <th className="py-2 px-4 font-medium text-muted">Kind</th>
                <th className="py-2 px-4 font-medium text-muted">Dates</th>
                <th className="py-2 px-4 font-medium text-muted text-right">Days</th>
                <th className="py-2 px-4 font-medium text-muted">Reason</th>
                <th className="py-2 px-4 font-medium text-muted">Status</th>
                <th className="py-2 px-4 font-medium text-muted">Decided by</th>
                <th className="py-2 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-6 px-4 text-center text-muted">
                    Loading…
                  </td>
                </tr>
              ) : !data || data.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 px-4 text-center text-muted">
                    No requests.
                  </td>
                </tr>
              ) : (
                data.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-b-0">
                    <td className="py-2 px-4 text-ink">
                      {r.type ? (
                        LEAVE_TYPE_LABELS[r.type]
                      ) : (
                        <span className="text-tag-amber-text">HR to pick</span>
                      )}
                      {r.isUnpaid && (
                        <span className="ml-1 text-[10px] text-tag-red-text">(unpaid)</span>
                      )}
                    </td>
                    <td className="py-2 px-4 text-muted">
                      {KIND_LABEL[r.kind]}
                      {r.kind === 'HALF_DAY' &&
                        r.half &&
                        ` (${r.half === 'FIRST' ? '1st' : '2nd'})`}
                    </td>
                    <td className="py-2 px-4 text-muted tabular-nums">
                      {dateRangeLabel(r.startDate, r.endDate)}
                      {r.kind === 'SHORT' &&
                        r.shortStart &&
                        r.shortEnd &&
                        ` ${r.shortStart}–${r.shortEnd}`}
                    </td>
                    <td className="py-2 px-4 text-right tabular-nums text-ink">{r.totalDays}</td>
                    <td className="py-2 px-4 text-muted text-xs max-w-xs truncate" title={r.reason}>
                      {r.reason}
                    </td>
                    <td className="py-2 px-4">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${STATUS_TONE[r.status]}`}
                      >
                        {STATUS_LABEL[r.status]}
                      </span>
                    </td>
                    <td className="py-2 px-4 text-muted text-xs">
                      <div>{r.approverName ?? '—'}</div>
                      {r.decisionNote && (
                        <div
                          className="text-[11px] text-tag-red-text mt-0.5 max-w-xs truncate"
                          title={r.decisionNote}
                        >
                          {r.decisionNote}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-4 text-right">
                      {r.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => handleCancel(r.id)}
                          disabled={cancel.isPending && cancel.variables === r.id}
                          className="text-xs text-tag-red-text hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                        >
                          {cancel.isPending && cancel.variables === r.id ? 'Cancelling…' : 'Cancel'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
