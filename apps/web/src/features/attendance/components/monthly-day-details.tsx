import type { TeamMonthlyDay } from '../types'
import { shiftTimeLabel } from './date-helpers'
import { timeLabel } from './my-attendance-helpers'
import {
  dayStatusLabel,
  dayTone,
  formatHours,
  formatMinutes,
  fullDateLabel,
} from './monthly-attendance-helpers'

export function MonthlyDayDetails({ day }: { day: TeamMonthlyDay }) {
  const record = day.record
  const rows = [
    day.expectedStart || day.expectedEnd
      ? [
          'Expected shift',
          `${shiftTimeLabel(day.expectedStart)} – ${shiftTimeLabel(day.expectedEnd)}`,
        ]
      : null,
    record?.checkedInAt ? ['Check-in', timeLabel(record.checkedInAt)] : null,
    record?.checkedOutAt ? ['Check-out', timeLabel(record.checkedOutAt)] : null,
    record?.isLate && day.holiday?.days !== 1
      ? ['Late by', formatMinutes(record.lateMinutes)]
      : null,
    record && record.totals.netMs > 0 ? ['Net worked', formatHours(record.totals.netMs)] : null,
    record && record.totals.breakMs > 0 ? ['Break', formatHours(record.totals.breakMs)] : null,
    record && record.totals.officeMs > 0 ? ['Office', formatHours(record.totals.officeMs)] : null,
    record && record.totals.remoteMs > 0 ? ['Remote', formatHours(record.totals.remoteMs)] : null,
  ].filter((row): row is string[] => row !== null)

  const explanation = day.holiday
    ? day.holiday.days === 1
      ? 'Paid holiday. No attendance is required.'
      : 'Paid half holiday. The remaining 0.5 day is a working period.'
    : day.state === 'ABSENT' && !record
      ? 'No attendance or approved leave recorded.'
      : day.state === 'OFF_DAY'
        ? 'Not scheduled to work.'
        : day.state === 'SCHEDULED'
          ? 'Scheduled workday. Attendance is not due yet.'
          : null

  return (
    <div className="w-72 rounded-xl border border-border bg-white p-3.5 shadow-xl">
      <div className="flex items-start justify-between gap-3 border-b border-border pb-2.5">
        <div>
          <div className="text-xs font-semibold text-ink">{fullDateLabel(day.date)}</div>
          <div className="mt-0.5 text-[10px] text-muted">Daily attendance details</div>
        </div>
        <span
          className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-medium ${dayTone(day.state)}`}
        >
          {dayStatusLabel(day)}
        </span>
      </div>

      {rows.length > 0 && (
        <dl className="mt-2.5 space-y-1.5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 text-[11px]">
              <dt className="text-muted">{label}</dt>
              <dd className="text-right font-medium tabular-nums text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {record?.leaveReason && (
        <div className="mt-2.5 rounded-md bg-tag-blue/45 px-2.5 py-2 text-[11px] text-tag-blue-text">
          {dayStatusLabel(day)}
          {record.leaveNote && <div className="mt-0.5 text-ink/70">{record.leaveNote}</div>}
        </div>
      )}
      {record?.note && (
        <div className="mt-2.5 border-t border-border pt-2.5 text-[11px] text-muted">
          {record.note}
        </div>
      )}
      {explanation && (
        <p className="mt-2.5 text-[11px] leading-relaxed text-muted">{explanation}</p>
      )}
    </div>
  )
}
