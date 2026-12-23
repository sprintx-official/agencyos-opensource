import { DEFAULT_POLICY } from '@agencyos/validation'
import type { TeamMonthlyDTO, TeamMonthlyDay, TeamMonthlyUser } from '@agencyos/types'
import { LEAVE_KIND_DAYS } from '@agencyos/types'

export type ExportCell = { value: string | number; style?: number }
export interface AttendanceExport {
  month: string
  rows: ExportCell[][]
  dateCount: number
  legend: string[][]
}

const exportLegend = [
  ['Code / column', 'Meaning'],
  ['H / H½', 'Paid full / half company holiday. Holiday totals use scheduled day equivalents.'],
  ['OFF', 'Not a scheduled workday.'],
  ['CL / SL / AL / OL', 'Casual / sick (medical) / annual / other approved leave.'],
  ['NP / ½ / SH', 'Unpaid leave / half-day leave / short leave.'],
  ['MC / NC / A', 'Missing checkout / no check-in recorded / past scheduled absence.'],
  ['Days', 'Scheduled day equivalents after company holidays.'],
  ['Late / Half day / Short Leaves / WFH', 'Occurrences; WFH includes days with any remote work.'],
  [
    'Leave columns',
    'Booked day equivalents: full 1, half 0.5, short 0.25; holidays do not cancel booked leave.',
  ],
  ['Absent', 'Recorded or inferred past scheduled absence after holiday credit.'],
  ['Not Mentioned', 'Missing check-in or checkout on an existing attendance record.'],
  [
    'Over time',
    'Hours above required shift duration, after holiday and leave allowances; not approved overtime pay.',
  ],
  ['Short time Days', 'Completed attendance days below the remaining required shift duration.'],
  ['Blank', 'No timestamp available; future empty dates are blank. No employee code is invented.'],
]

function legendFor(timeZone: string): string[][] {
  const offset = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(new Date())
    .find((part) => part.type === 'timeZoneName')
    ?.value.replace('GMT', 'UTC')
  return [
    ...exportLegend,
    ['Times', `${timeZone} (${offset}); checkout may be on the following day.`],
  ]
}

const summaryHeaders = [
  'Days',
  'Late',
  'Half day',
  'NoPay Leave',
  'Annual Leave',
  'Med. Leave',
  'Casual Leave',
  'Short Leaves',
  'Not Mentioned',
  'WFH',
  'Over time',
  'Short time Days',
  'Holidays',
  'Absent',
]

function clock(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso))
}

function leaveWeight(day: TeamMonthlyDay): number {
  if (day.leave) return LEAVE_KIND_DAYS[day.leave.kind]
  return day.leaveReason || day.status === 'ON_LEAVE' ? 1 : 0
}

function marker(day: TeamMonthlyDay): string {
  const leave = day.leave
  if (leave || day.leaveReason || day.status === 'ON_LEAVE') {
    const code = leave?.isUnpaid
      ? 'NP'
      : { CASUAL: 'CL', SICK: 'SL', ANNUAL: 'AL', OTHER: 'OL' }[
          leave?.type ?? day.leaveReason ?? 'OTHER'
        ]
    return `${code}${leave?.kind === 'HALF_DAY' ? ' ½' : leave?.kind === 'SHORT' ? ' SH' : ''}`
  }
  if (day.holiday) return day.holiday.days === 1 ? 'H' : 'H½'
  if (!day.scheduled) return 'OFF'
  return day.state === 'ABSENT' ? 'A' : ''
}

function dayCells(day: TeamMonthlyDay, timeZone: string): [ExportCell, ExportCell] {
  const record = day.record
  const style = day.holiday
    ? 3
    : !day.scheduled
      ? 2
      : leaveWeight(day)
        ? 4
        : day.state === 'ABSENT' || day.state === 'MISSED_CHECKOUT'
          ? 5
          : 0
  const checkIn = clock(record?.checkedInAt, timeZone)
  const checkOut = clock(record?.checkedOutAt, timeZone)
  const label = marker(day)
  return [
    { value: checkIn || label || (record && checkOut ? 'NC' : ''), style },
    { value: checkOut || (record?.status === 'MISSED_CHECKOUT' ? 'MC' : label), style },
  ]
}

function duration(start: string | null, end: string | null): number {
  if (!start || !end) return 0
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
  const difference = minutes(end) - minutes(start)
  return (difference <= 0 ? difference + 1440 : difference) * 60_000
}

function totals(user: TeamMonthlyUser): number[] {
  let half = 0,
    unpaid = 0,
    annual = 0,
    sick = 0,
    casual = 0,
    short = 0
  let missing = 0,
    wfh = 0,
    overtime = 0,
    shortDays = 0
  for (const day of user.heatmap) {
    const weight = leaveWeight(day)
    if (day.scheduled && weight) {
      if (day.leave?.kind === 'HALF_DAY') half++
      if (day.leave?.kind === 'SHORT') short++
      if (day.leave?.isUnpaid) unpaid += weight
      else {
        const type = day.leave?.type ?? day.leaveReason
        if (type === 'ANNUAL') annual += weight
        if (type === 'SICK') sick += weight
        if (type === 'CASUAL') casual += weight
      }
    }
    const record = day.record
    if (record?.status === 'MISSED_CHECKOUT' || (record?.checkedOutAt && !record.checkedInAt))
      missing++
    if (day.remoteMs > 0) wfh++
    if (record?.status !== 'CLOSED' || !record.checkedInAt || !record.checkedOutAt) continue
    const required = day.scheduled
      ? duration(day.expectedStart, day.expectedEnd) *
        Math.max(0, 1 - (day.holiday?.days ?? 0) - weight)
      : 0
    overtime += Math.max(0, day.netMs - required) / 3_600_000
    if (required > 0 && day.netMs < required) shortDays++
  }
  return [
    user.workdaysInMonth,
    user.summary.late,
    half,
    unpaid,
    annual,
    sick,
    casual,
    short,
    missing,
    wfh,
    Math.round(overtime * 100) / 100,
    shortDays,
    user.summary.holidays ?? 0,
    user.summary.absent,
  ]
}

export function buildMonthlyExport(
  data: TeamMonthlyDTO,
  timeZone: string = DEFAULT_POLICY.timezone,
): AttendanceExport {
  const [year, month] = data.month.split('-').map(Number)
  const dateCount = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const dates = Array.from({ length: dateCount }, (_, i) =>
    new Date(Date.UTC(year, month - 1, i + 1))
      .toLocaleDateString('en-GB', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
      .replaceAll(' ', '-'),
  )
  const rows: ExportCell[][] = [
    [...['', 'Emp. ID', 'Name', 'Time'], ...dates, ...summaryHeaders].map((value) => ({
      value,
      style: 1,
    })),
  ]
  data.users.forEach((user, index) => {
    const first: ExportCell[] = [
      index + 1,
      user.employeeCode ?? '',
      `${user.user.firstName} ${user.user.lastName}`,
      'Check in',
    ].map((value) => ({ value }))
    const second: ExportCell[] = ['', '', '', 'Check out'].map((value) => ({ value }))
    const days = new Map(user.heatmap.map((day) => [day.date, day]))
    for (let n = 1; n <= dateCount; n++) {
      const day = days.get(`${data.month}-${String(n).padStart(2, '0')}`)
      const [a, b] = day ? dayCells(day, timeZone) : [{ value: '' }, { value: '' }]
      first.push(a)
      second.push(b)
    }
    for (const value of totals(user)) {
      first.push({ value })
      second.push({ value: '' })
    }
    rows.push(first, second)
  })
  return { month: data.month, dateCount, rows, legend: legendFor(timeZone) }
}

export function monthlyExportCsv(report: AttendanceExport): string {
  return (
    '\uFEFF' +
    report.rows
      .map((row) =>
        row
          .map(({ value }) => {
            let text = String(value)
            const leading = text
              .split('')
              .filter((char) => char.charCodeAt(0) > 31)
              .join('')
              .trimStart()
            if (typeof value === 'string' && /^[=+@-]/u.test(leading)) text = `'${text}`
            return `"${text.replaceAll('"', '""')}"`
          })
          .join(','),
      )
      .join('\r\n')
  )
}
