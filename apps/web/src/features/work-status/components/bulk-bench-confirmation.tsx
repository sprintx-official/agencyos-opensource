import type { BulkBenchAction, BulkBenchScope } from '@agencyos/types'
import { formatDuration } from './duration-fields'

interface BulkBenchConfirmationProps {
  action: BulkBenchAction
  scope: BulkBenchScope
  summary: { people: number; rows: number; hours: number }
}

export function BulkBenchConfirmation({ action, scope, summary }: BulkBenchConfirmationProps) {
  const question =
    action === 'DECLARE_SELF'
      ? 'Submit selected bench requests?'
      : action === 'ADD'
        ? 'Add approved bench entries?'
        : 'Approve selected requests?'

  return (
    <div className="mx-auto max-w-xl">
      <div className="rounded-xl border border-border bg-warm p-5">
        <p className="text-lg font-semibold text-ink">{question}</p>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            ['People', summary.people],
            [action === 'APPROVE' ? 'Requests' : 'Days', summary.rows],
            ['Total', formatDuration(summary.hours)],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-lg bg-white p-3 text-center">
              <p className="text-lg font-semibold text-ink">{value}</p>
              <p className="text-[11px] uppercase tracking-wide text-muted">{label}</p>
            </div>
          ))}
        </div>
        {scope === 'TEAM' && (
          <p className="mt-4 text-xs text-muted">
            {action === 'APPROVE'
              ? 'Each selected pending request will be approved independently.'
              : 'Separate daily records will be applied to every selected eligible member.'}
          </p>
        )}
      </div>
    </div>
  )
}
