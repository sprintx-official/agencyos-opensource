import { useState } from 'react'
import { useMyAttendanceByDate } from '../api'
import { LateBadge } from './late-badge'
import { LoadingSpinner, PeriodNav, StatusBadge } from './my-attendance-shared'
import { fmtHours, timeLabel, shiftTimeLabel } from './my-attendance-helpers'
import { localDateStr } from './date-helpers'
import type { AttendanceRecordDTO } from '../types'

function shiftDateStr(s: string, deltaDays: number): string {
  const [y, m, day] = s.split('-').map(Number)
  const d = new Date(y, m - 1, day + deltaDays)
  return localDateStr(d)
}

function fullDateLabel(s: string): string {
  return new Date(s + 'T00:00:00').toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide font-medium text-muted">{label}</div>
      <div className="text-sm font-medium text-ink tabular-nums mt-0.5">{value}</div>
    </div>
  )
}

function DetailCard({ record }: { record: AttendanceRecordDTO }) {
  return (
    <div className="bg-white border border-border rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <StatusBadge record={record} />
          {record.isLate && (
            <LateBadge
              record={{
                expectedStart: record.expectedStart,
                isLate: record.isLate,
                lateMinutes: record.lateMinutes,
              }}
            />
          )}
        </div>
      </div>

      <div className="px-5 py-4 grid grid-cols-2 md:grid-cols-4 gap-4">
        <Field label="Check-in" value={timeLabel(record.checkedInAt)} />
        <Field label="Check-out" value={timeLabel(record.checkedOutAt)} />
        <Field label="Total hours" value={fmtHours(record.totals.netMs)} />
        <Field label="Break time" value={fmtHours(record.totals.breakMs)} />
        <Field label="Office hours" value={fmtHours(record.totals.officeMs)} />
        <Field label="Remote hours" value={fmtHours(record.totals.remoteMs)} />
        {record.expectedStart && (
          <Field label="Expected start" value={shiftTimeLabel(record.expectedStart)} />
        )}
        {record.expectedEnd && (
          <Field label="Expected end" value={shiftTimeLabel(record.expectedEnd)} />
        )}
      </div>

      {(record.segments.length > 0 || record.breaks.length > 0) && (
        <div className="px-5 py-4 border-t border-border space-y-3">
          {record.segments.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wide font-medium text-muted mb-1.5">
                Work segments
              </div>
              <ul className="space-y-1">
                {record.segments.map((s) => (
                  <li key={s.id} className="text-sm text-ink tabular-nums">
                    <span
                      className={`inline-block w-14 text-[10px] uppercase tracking-wide font-medium ${s.location === 'OFFICE' ? 'text-tag-green-text' : 'text-tag-blue-text'}`}
                    >
                      {s.location}
                    </span>
                    {timeLabel(s.startedAt)} → {timeLabel(s.endedAt)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {record.breaks.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wide font-medium text-muted mb-1.5">
                Breaks
              </div>
              <ul className="space-y-1">
                {record.breaks.map((b) => (
                  <li key={b.id} className="text-sm text-ink tabular-nums">
                    <span className="inline-block w-14 text-[10px] uppercase tracking-wide font-medium text-muted">
                      Break
                    </span>
                    {timeLabel(b.startedAt)} → {timeLabel(b.endedAt)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {(record.note || record.leaveNote) && (
        <div className="px-5 py-4 border-t border-border">
          <div className="text-[10px] uppercase tracking-wide font-medium text-muted mb-1">
            Note
          </div>
          <div className="text-sm text-ink">{record.leaveNote || record.note}</div>
        </div>
      )}
    </div>
  )
}

export function MyDailyView() {
  const [date, setDate] = useState(localDateStr(new Date()))
  const { data, isLoading } = useMyAttendanceByDate(date)

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <h2 className="text-sm font-medium text-ink">Daily — {fullDateLabel(date)}</h2>
        <PeriodNav
          label={fullDateLabel(date)}
          onPrev={() => setDate((d) => shiftDateStr(d, -1))}
          onNext={() => setDate((d) => shiftDateStr(d, 1))}
        />
      </div>

      {isLoading ? (
        <LoadingSpinner />
      ) : data ? (
        <DetailCard record={data} />
      ) : (
        <div className="bg-white border border-border rounded-lg p-8 text-center text-muted text-sm">
          No attendance record for this day.
        </div>
      )}
    </div>
  )
}
