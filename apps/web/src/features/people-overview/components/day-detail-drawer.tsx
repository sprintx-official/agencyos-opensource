import { Modal } from '@/shared/components/modal'

import { Link, useLocation } from 'react-router'
import { X } from 'lucide-react'
import type { BenchReason, PeopleDayTimeEntry } from '@agencyos/types'
import { UserAvatar } from '@/shared/components/user-avatar'
import { hm, fmtTime } from '@/features/attendance/lib/duty-helpers'
import { usePeopleDay } from '../api'
import { fmtHours } from '../lib/week'
import { DayTimeline } from './day-timeline'

const BENCH_REASON_LABEL: Record<BenchReason, string> = {
  NO_ASSIGNED_WORK: 'No assigned work',
  WAITING_FOR_FEEDBACK: 'Waiting for feedback',
  BLOCKED: 'Blocked',
  TRAINING: 'Training',
  INTERNAL_SUPPORT: 'Internal support',
  OTHER: 'Other',
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 mb-6">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">{title}</h3>
      {children}
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-3.5 py-3">
      <div className="text-[9.5px] font-semibold uppercase tracking-wide text-muted/70">
        {label}
      </div>
      <div className="text-[13px] font-medium text-ink mt-1 tabular-nums">{value}</div>
    </div>
  )
}

function formatDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00.000Z').toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function DayDetailDrawer({
  userId,
  date,
  onClose,
}: {
  userId: string
  date: string
  onClose: () => void
}) {
  const { data, isLoading } = usePeopleDay(userId, date)

  const att = data?.attendance
  const ws = data?.workDayStatus
  const name = data ? `${data.user.firstName} ${data.user.lastName}`.trim() : ''

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Day detail"
      className="fixed inset-0 flex justify-end bg-ink/20"
    >
      <aside className="fixed inset-y-0 right-0 w-full sm:w-125 max-w-full z-60 bg-white border-l border-border shadow-xl flex flex-col overflow-hidden animate-slide-in-right pt-[env(safe-area-inset-top,0px)]">
        <div className="px-5 pt-4 pb-4 border-b border-border shrink-0">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted/60">
              Day detail
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 text-muted hover:text-ink hover:bg-surface rounded-md cursor-pointer transition-colors"
            >
              <X size={16} />
            </button>
          </div>
          {data && (
            <div className="flex items-center gap-3">
              <UserAvatar name={name} src={data.user.avatarUrl} userId={data.user.id} size="md" />
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-ink truncate">{name}</h2>
                <div className="text-[12px] text-muted">{formatDate(date)}</div>
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {isLoading || !data ? (
            <div className="text-sm text-muted py-10 text-center">Loading…</div>
          ) : (
            <>
              <Section title="Attendance">
                {att ? (
                  <>
                    <div className="grid grid-cols-2 gap-px bg-border border border-border rounded-xl overflow-hidden">
                      <Metric label="Status" value={att.status.replace('_', ' ')} />
                      <Metric label="Net worked" value={hm(att.totals.netMs)} />
                      <Metric
                        label="Check-in"
                        value={
                          att.isLate
                            ? `${fmtTime(att.checkedInAt)} (late ${att.lateMinutes}m)`
                            : fmtTime(att.checkedInAt)
                        }
                      />
                      <Metric label="Check-out" value={fmtTime(att.checkedOutAt)} />
                    </div>
                    {att.segments.length > 0 && <DayTimeline record={att} />}
                    {att.breaks.length > 0 && (
                      <div className="text-[11px] text-muted/70 pt-2">
                        {att.breaks.length} break{att.breaks.length === 1 ? '' : 's'} ·{' '}
                        {hm(att.totals.breakMs)} total
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-sm text-muted rounded-xl border border-border bg-surface px-4 py-3">
                    No attendance record for this day.
                  </div>
                )}
              </Section>

              <Section
                title={`Tracked hours (${fmtHours(data.timeEntries.reduce((s, e) => s + e.hours, 0))}h)`}
              >
                {data.timeEntries.length > 0 ? (
                  <div className="space-y-1.5">
                    {data.timeEntries.map((e) => (
                      <TimeEntryRow key={e.id} entry={e} />
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-muted rounded-xl border border-border bg-surface px-4 py-3">
                    No time logged.
                  </div>
                )}
              </Section>

              <Section title="Work-day ledger">
                {ws ? (
                  <>
                    <div className="grid grid-cols-2 gap-px bg-border border border-border rounded-xl overflow-hidden">
                      <Metric label="Expected" value={`${fmtHours(ws.expectedHours)}h`} />
                      <Metric label="Approved work" value={`${fmtHours(ws.approvedWorkHours)}h`} />
                      <Metric label="Bench" value={`${fmtHours(ws.approvedBenchHours)}h`} />
                      <Metric label="Leave" value={`${fmtHours(ws.approvedLeaveHours)}h`} />
                      <Metric label="Missing" value={`${fmtHours(ws.missingHours)}h`} />
                      <Metric label="Review" value={ws.reviewStatus.replace('_', ' ')} />
                    </div>
                    {ws.benchRequests.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {ws.benchRequests.map((b) => (
                          <div key={b.id} className="rounded-lg bg-warm/50 px-3 py-2">
                            <div className="flex items-center justify-between text-[12px]">
                              <span className="font-medium text-ink">
                                {BENCH_REASON_LABEL[b.reason]}
                              </span>
                              <span className="tabular-nums text-amber-600">
                                {fmtHours(b.hours)}h
                              </span>
                            </div>
                            <div className="flex items-center justify-between mt-0.5 text-[11px] text-muted">
                              <span>{b.note || '—'}</span>
                              <span className="uppercase tracking-wide">{b.status}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-sm text-muted rounded-xl border border-border bg-surface px-4 py-3">
                    No work-day status recorded.
                  </div>
                )}
              </Section>
            </>
          )}
        </div>
      </aside>
    </Modal>
  )
}

function TimeEntryRow({ entry }: { entry: PeopleDayTimeEntry }) {
  const location = useLocation()
  const context = entry.taskTitle ?? entry.deliverableName ?? entry.projectName ?? 'Unassigned'
  const sub = entry.projectName && context !== entry.projectName ? entry.projectName : null
  return (
    <div className="rounded-lg bg-warm/50 px-3 py-2">
      <div className="flex items-center justify-between text-[12px]">
        {entry.taskId && entry.taskTitle ? (
          <Link
            to={`/tasks/${entry.taskId}`}
            state={{ backgroundLocation: location }}
            className="min-w-0 truncate font-medium text-ink underline-offset-2 hover:underline focus-visible:underline"
          >
            {entry.taskTitle}
          </Link>
        ) : (
          <span className="min-w-0 truncate font-medium text-ink">{context}</span>
        )}
        <span className="tabular-nums text-ink shrink-0 ml-2">{fmtHours(entry.hours)}h</span>
      </div>
      {(sub || entry.description) && (
        <div className="text-[11px] text-muted mt-0.5 truncate">
          {[sub, entry.description].filter(Boolean).join(' · ')}
        </div>
      )}
    </div>
  )
}
