import type { AttendanceHolidayDay, AttendanceRecordDTO } from '@agencyos/types'

export function StatusPill({
  record,
  holiday,
}: {
  record: AttendanceRecordDTO | null
  holiday?: AttendanceHolidayDay | null
}) {
  if (holiday && !record?.checkedInAt)
    return (
      <span
        className="inline-flex whitespace-nowrap rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] text-cyan-900"
        title={holiday.name}
      >
        {holiday.days === 1 ? 'Holiday' : 'Half holiday'}
      </span>
    )
  if (!record) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-warm px-2 py-0.5 text-[11px] font-medium text-muted">
        Not in
      </span>
    )
  }
  if (record.status === 'CLOSED') {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-tag-blue px-2 py-0.5 text-[11px] font-medium text-tag-blue-text">
        Checked out
      </span>
    )
  }
  if (record.status === 'MISSED_CHECKOUT') {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-tag-red px-2 py-0.5 text-[11px] font-medium text-tag-red-text">
        Missed checkout
      </span>
    )
  }
  if (record.status === 'NO_SHOW') {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-warm px-2 py-0.5 text-[11px] font-medium text-muted">
        No-show
      </span>
    )
  }
  if (record.status === 'ON_LEAVE' || record.leaveReason != null) {
    const reasonLabel =
      record.leaveReason === 'SICK'
        ? 'Sick'
        : record.leaveReason === 'CASUAL'
          ? 'Casual'
          : record.leaveReason === 'ANNUAL'
            ? 'Annual'
            : 'Other'
    return (
      <span
        className="inline-flex whitespace-nowrap rounded-full bg-tag-amber/40 px-2 py-0.5 text-[11px] font-medium text-tag-amber-text"
        title={record.leaveNote ? `${reasonLabel}: ${record.leaveNote}` : reasonLabel}
      >
        On leave
      </span>
    )
  }
  const onBreak = record.breaks.some((b) => b.endedAt === null)
  return onBreak ? (
    <span className="inline-flex whitespace-nowrap rounded-full bg-tag-amber px-2 py-0.5 text-[11px] font-medium text-tag-amber-text">
      On break
    </span>
  ) : (
    <span className="inline-flex whitespace-nowrap rounded-full bg-tag-green px-2 py-0.5 text-[11px] font-medium text-tag-green-text">
      On duty
    </span>
  )
}
