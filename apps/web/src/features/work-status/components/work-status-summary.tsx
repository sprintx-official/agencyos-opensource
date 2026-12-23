import { useMyWorkStatus } from '../api'
import { buildWorkStatusSummary } from '../work-status-state'
import { DeclareBenchPopover } from './declare-bench-popover'

export function WorkStatusSummary({ compact = false }: { compact?: boolean }) {
  const { data, isLoading } = useMyWorkStatus()

  if (isLoading || !data) return null

  const summary = buildWorkStatusSummary(data)

  return (
    <div className={`${compact ? 'mt-2' : 'mt-3'} rounded-md border border-border bg-warm/30 p-2`}>
      {data.expectedHours === 0 ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink">Work status</span>
          <span className="text-[11px] text-muted">No expected hours today</span>
        </div>
      ) : (
        <>
          <div className="mb-2 text-xs font-medium text-ink">Work status</div>
          <div className="grid grid-cols-4 gap-1 text-[10px]">
            <Stat label="Tracked" value={summary.tracked} />
            <Stat label="Bench" value={summary.bench} />
            <Stat label="Leave" value={summary.leave} />
            <Stat
              label="Missing"
              value={summary.missing}
              className={data.missingHours > 0 ? 'text-tag-red-text' : 'text-tag-green-text'}
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[10px] text-muted">
              Expected {summary.expected}
              {summary.pendingHours > 0 && <span> · {summary.pending} bench pending</span>}
            </span>
            <DeclareBenchPopover date={summary.date} maxHours={summary.remainingHours} />
          </div>
        </>
      )}
    </div>
  )
}

function Stat({
  label,
  value,
  className = 'text-ink',
}: {
  label: string
  value: string
  className?: string
}) {
  return (
    <div>
      <div className="text-muted">{label}</div>
      <div className={`font-medium tabular-nums ${className}`}>{value}</div>
    </div>
  )
}
