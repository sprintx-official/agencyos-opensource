import { useState } from 'react'
import { CheckCheck, Plus, Users } from 'lucide-react'
import type { BulkBenchAction, TeamInfo } from '@agencyos/types'
import { BulkBenchDialog } from './bulk-bench-dialog'

export function BenchManagementPanel({
  teams,
  isLoading,
}: {
  teams: TeamInfo[]
  isLoading?: boolean
}) {
  const [action, setAction] = useState<BulkBenchAction | null>(null)

  if (isLoading) {
    return <div className="h-44 animate-pulse rounded-xl border border-border bg-white" />
  }

  return (
    <div className="rounded-xl border border-border bg-white p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-tag-blue">
          <Users size={18} className="text-tag-blue-text" />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-ink">Bench management</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Preview daily remaining capacity, then add or approve bench across a week or month.
          </p>
        </div>
      </div>

      {teams.length === 0 ? (
        <p className="mt-6 rounded-lg bg-warm p-4 text-sm text-muted">
          No active teams are available.
        </p>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            data-manage="employees teamAttendance"
            type="button"
            onClick={() => setAction('ADD')}
            className="flex items-center gap-3 rounded-xl border border-border p-4 text-left transition hover:bg-warm"
          >
            <Plus size={18} className="text-tag-blue-text" />
            <span>
              <span className="block text-sm font-semibold text-ink">Add bench</span>
              <span className="mt-0.5 block text-xs text-muted">Selected member or whole team</span>
            </span>
          </button>
          <button
            data-manage="employees teamAttendance"
            type="button"
            onClick={() => setAction('APPROVE')}
            className="flex items-center gap-3 rounded-xl border border-border p-4 text-left transition hover:bg-warm"
          >
            <CheckCheck size={18} className="text-tag-green-text" />
            <span>
              <span className="block text-sm font-semibold text-ink">Approve requests</span>
              <span className="mt-0.5 block text-xs text-muted">Review pending weekly/monthly</span>
            </span>
          </button>
        </div>
      )}

      {action && (
        <BulkBenchDialog teams={teams} initialAction={action} onClose={() => setAction(null)} />
      )}
    </div>
  )
}
