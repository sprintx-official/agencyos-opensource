import { SelectMenu } from '@/shared/components/select-menu'
import { BENCH_REASONS } from '../bench-reasons'
import { useEffect, useState } from 'react'
import { CalendarRange, Plus } from 'lucide-react'
import type { BenchReason, BulkBenchPeriod, TeamInfo, WorkStatusReviewRow } from '@agencyos/types'
import { WidgetCard } from '@/features/team-lead-dashboard/components/widget-card'
import { useAuthStore } from '@/shared/lib/auth'
import { useAddBenchForMember, useReviewBenchRequest } from '../api'
import { canReviewBenchRow } from '../bulk-bench-state'
import { remainingBenchHoursForStatus, workStatusExceptions } from '../work-status-state'
import {
  decimalHoursToParts,
  DurationFields,
  durationPartsToHours,
  formatDuration,
} from './duration-fields'
import { BulkBenchDialog } from './bulk-bench-dialog'

function fmt(value: number): string {
  return formatDuration(value)
}

function AddBenchEditor({ row }: { row: WorkStatusReviewRow }) {
  const maxHours = remainingBenchHoursForStatus(row.status)
  const [open, setOpen] = useState(false)
  const [duration, setDuration] = useState(() => decimalHoursToParts(maxHours || 1))
  const [reason, setReason] = useState<BenchReason>('NO_ASSIGNED_WORK')
  const [note, setNote] = useState('')
  const mutation = useAddBenchForMember()
  const numericHours = durationPartsToHours(duration)
  const minutes = Number(duration.minutes) || 0
  const canSubmit = numericHours > 0 && numericHours <= maxHours && minutes >= 0 && minutes < 60
  const editorId = `add-bench-${row.status.id}`
  const personName = `${row.user.firstName} ${row.user.lastName}`.trim()

  useEffect(() => {
    setDuration(decimalHoursToParts(maxHours || 1))
  }, [maxHours])

  const submit = () => {
    if (!canSubmit) return
    mutation.mutate(
      {
        userId: row.user.id,
        date: row.status.date,
        hours: numericHours,
        reason,
        note,
      },
      {
        onSuccess: () => {
          setOpen(false)
          setNote('')
        },
      },
    )
  }

  return (
    <div className="w-full">
      <div className="flex justify-end">
        <button
          data-manage="employees teamAttendance"
          type="button"
          aria-expanded={open}
          aria-controls={editorId}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-ink hover:bg-warm"
        >
          <Plus size={12} />
          Add bench
        </button>
      </div>
      {open && (
        <div
          id={editorId}
          role="region"
          aria-label={`Add bench for ${personName}`}
          className="mt-3 rounded-lg border border-border bg-surface/60 p-3"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="truncate text-xs font-semibold text-ink">Add bench for {personName}</p>
            <span className="shrink-0 text-[10px] text-muted">{row.status.date}</span>
          </div>
          <div className="space-y-2.5">
            <DurationFields value={duration} onChange={setDuration} maxHours={maxHours} />
            <label className="text-[11px] text-muted">
              Reason
              <SelectMenu
                value={reason}
                options={BENCH_REASONS}
                onChange={setReason}
                ariaLabel="Reason"
                className="mt-1 w-full"
              />
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              placeholder="Optional note"
              rows={2}
              className="w-full resize-none rounded-md border border-border bg-white px-2 py-1 text-xs text-ink"
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <span className="text-[11px] text-muted">Max {fmt(maxHours)} remaining</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-1 text-xs text-muted hover:bg-warm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutation.isPending || !canSubmit}
                onClick={submit}
                className="rounded-md bg-ink px-2 py-1 text-xs font-medium text-white disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

interface BenchManagerConfig {
  teams: TeamInfo[]
  initialTeamId: string
  initialMemberId?: string | null
  initialPeriod: BulkBenchPeriod
  initialDate: Date
}

export function WorkStatusReviewCard({
  rows,
  benchManager,
}: {
  rows: WorkStatusReviewRow[]
  benchManager?: BenchManagerConfig
}) {
  const review = useReviewBenchRequest()
  const exceptions = workStatusExceptions(rows)
  const [managerOpen, setManagerOpen] = useState(false)
  const actorId = useAuthStore((state) => state.user?.id)

  return (
    <>
      <WidgetCard
        title="Work status"
        meta="Today"
        action={
          benchManager ? (
            <button
              type="button"
              onClick={() => setManagerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-ink hover:bg-warm"
            >
              <CalendarRange size={12} />
              Manage bench
            </button>
          ) : undefined
        }
      >
        {exceptions.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">No time exceptions</p>
        ) : (
          <div className="max-h-[32rem] divide-y divide-border overflow-y-auto pr-1">
            {exceptions.map((row) => {
              const pendingBench = row.status.benchRequests.filter(
                (request) => request.status === 'PENDING',
              )
              const remainingBench = remainingBenchHoursForStatus(row.status)
              const canReviewRow = canReviewBenchRow(actorId, row.user.id)
              return (
                <article key={row.status.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium text-ink">
                      {row.user.firstName} {row.user.lastName}
                    </span>
                    <span
                      className={`shrink-0 text-xs font-medium ${row.status.missingHours > 0 ? 'text-tag-red-text' : 'text-tag-amber-text'}`}
                    >
                      {row.status.missingHours > 0
                        ? `${fmt(row.status.missingHours)} missing`
                        : 'Review'}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-muted">
                    {fmt(row.status.approvedWorkHours)} tracked ·{' '}
                    {fmt(row.status.approvedBenchHours)} bench · {fmt(row.status.expectedHours)}{' '}
                    expected
                  </div>
                  {pendingBench.map((request) => (
                    <div key={request.id} className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-muted">
                        {fmt(request.hours)} bench pending
                      </span>
                      {canReviewRow ? (
                        <span className="flex gap-1">
                          <button
                            data-manage="employees teamAttendance"
                            type="button"
                            disabled={review.isPending}
                            onClick={() => review.mutate({ id: request.id, decision: 'reject' })}
                            className="rounded-md px-2 py-1 text-[11px] text-muted hover:bg-warm disabled:opacity-50"
                          >
                            Reject
                          </button>
                          <button
                            data-manage="employees teamAttendance"
                            type="button"
                            disabled={review.isPending}
                            onClick={() => review.mutate({ id: request.id, decision: 'approve' })}
                            className="rounded-md bg-ink px-2 py-1 text-[11px] font-medium text-white disabled:opacity-50"
                          >
                            Approve
                          </button>
                        </span>
                      ) : (
                        <span className="text-[11px] text-tag-amber-text">
                          Awaiting HR/Owner approval
                        </span>
                      )}
                    </div>
                  ))}
                  {remainingBench > 0 && canReviewRow && (
                    <div className="mt-2">
                      <AddBenchEditor row={row} />
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </WidgetCard>
      {managerOpen && benchManager && (
        <BulkBenchDialog
          teams={benchManager.teams}
          isTeamLeadEntry
          initialAction="ADD"
          initialTeamId={benchManager.initialTeamId}
          initialMemberId={benchManager.initialMemberId}
          initialPeriod={benchManager.initialPeriod}
          initialDate={benchManager.initialDate}
          onClose={() => setManagerOpen(false)}
        />
      )}
    </>
  )
}
