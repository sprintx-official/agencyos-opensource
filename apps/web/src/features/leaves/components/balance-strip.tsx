import { extractErrorMessage } from '@/shared/lib/api'
import { useMyLeaveBalance } from '../api'
import { leavePeriodLabel } from './leaves-helpers'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'

export function BalanceStrip() {
  const { data, error, isLoading } = useMyLeaveBalance()
  if (error && !data) {
    return (
      <p role="alert" className="mb-5 text-sm text-muted">
        {extractErrorMessage(error, 'Could not load leave balances')}
      </p>
    )
  }
  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-lg bg-warm px-4 py-3 h-20 animate-pulse" />
        ))}
      </div>
    )
  }
  return (
    <>
      <p className="mb-2 text-xs text-muted">
        {data.period ? leavePeriodLabel(data.period) : data.year}
      </p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {data.buckets.map((b) => (
          <div key={b.type} className="rounded-lg bg-warm px-4 py-3">
            <div className="text-[10px] uppercase tracking-wide font-medium text-muted">
              {LEAVE_TYPE_LABELS[b.type]}
            </div>
            <div className="text-2xl font-semibold tabular-nums mt-0.5 text-ink">
              {b.remaining} / {b.allocated}
            </div>
            <div className="text-[11px] text-muted">{b.used} used</div>
          </div>
        ))}
      </div>
    </>
  )
}
