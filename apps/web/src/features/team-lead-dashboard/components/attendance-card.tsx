import { UserAvatar } from '@/shared/components/user-avatar'
import type {
  AttendanceLocation,
  AttendanceRecordDTO,
  AttendanceStatus,
  TeamDailyDTO,
  TeamMonthlyDay,
  TeamWeeklyDayCell,
  UserSummary,
} from '@agencyos/types'
import { WidgetCard } from './widget-card'
import { MemberDayGrid, type GridMember } from './member-day-grid'
import type { AttendanceResult } from '../types'

function fullName(u: { firstName: string; lastName: string }): string {
  return `${u.firstName} ${u.lastName}`
}

type Tone = 'checked-out' | 'missed' | 'absent' | 'leave' | 'break' | 'remote' | 'office' | 'none'

interface StatusInput {
  status: AttendanceStatus | null
  onBreak?: boolean
  openLocation?: AttendanceLocation | null
  leaveReason?: string | null
}

function attendanceStatus({ status, onBreak, openLocation, leaveReason }: StatusInput): {
  label: string
  tone: Tone
} {
  if (leaveReason != null || status === 'ON_LEAVE') return { label: 'On leave', tone: 'leave' }
  switch (status) {
    case 'CLOSED':
      return { label: 'Checked out', tone: 'checked-out' }
    case 'MISSED_CHECKOUT':
      return { label: 'Missed checkout', tone: 'missed' }
    case 'NO_SHOW':
      return { label: 'No-show', tone: 'absent' }
    case 'OPEN':
      if (onBreak) return { label: 'On break', tone: 'break' }
      if (openLocation === 'REMOTE') return { label: 'Remote', tone: 'remote' }
      return { label: 'In office', tone: 'office' }
    default:
      return { label: 'Not in', tone: 'none' }
  }
}

const TONE_DOT: Record<Tone, string> = {
  'checked-out': 'bg-tag-blue-text',
  missed: 'bg-tag-red-text',
  absent: 'bg-muted/40',
  leave: 'bg-tag-amber-text',
  break: 'bg-tag-amber-text',
  remote: 'bg-tag-purple-text',
  office: 'bg-tag-green-text',
  none: 'bg-muted/40',
}

const TONE_TEXT: Record<Tone, string> = {
  'checked-out': 'text-tag-blue-text',
  missed: 'text-tag-red-text',
  absent: 'text-muted',
  leave: 'text-tag-amber-text',
  break: 'text-tag-amber-text',
  remote: 'text-tag-purple-text',
  office: 'text-tag-green-text',
  none: 'text-muted',
}

function dayStatus(record: AttendanceRecordDTO | null): { label: string; dot: string } {
  const { label, tone } = attendanceStatus({
    status: record?.status ?? null,
    onBreak: record?.breaks?.some((b) => b.endedAt === null),
    openLocation: record?.segments?.find((s) => s.endedAt === null)?.location ?? null,
    leaveReason: record?.leaveReason ?? null,
  })
  return { label, dot: TONE_DOT[tone] }
}

type GridCell = Pick<
  TeamWeeklyDayCell,
  'netMs' | 'officeMs' | 'remoteMs' | 'status' | 'leaveReason' | 'onBreak' | 'openLocation'
>

function cellStatusText(cell: GridCell | undefined): { label: string; className: string } {
  if (!cell?.status && !cell?.leaveReason) return { label: '—', className: 'text-muted' }
  const { label, tone } = attendanceStatus(cell)
  return { label, className: TONE_TEXT[tone] }
}

function DayRows({ rows }: { rows: TeamDailyDTO['rows'] }) {
  if (!rows.length) return <p className="text-sm text-muted py-6 text-center">No team members</p>
  return (
    <div className="divide-y divide-border">
      {rows.map(({ user, record }) => {
        const status = dayStatus(record)
        return (
          <div key={user.id} className="flex items-center gap-2.5 py-2.5">
            <UserAvatar name={fullName(user)} src={user.avatarUrl} userId={user.id} size="sm" />
            <span className="text-[13px] font-medium text-ink truncate flex-1">
              {fullName(user)}
            </span>
            <span className="flex items-center gap-1.5 shrink-0 text-[11px] text-muted">
              <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

interface GridSource {
  members: GridMember[]
  days: string[]
  lookup: Map<string, Map<string, GridCell>>
}

function buildGrid(
  users: { user: UserSummary; cells: (GridCell & { date: string })[] }[],
): GridSource {
  const members = users.map((u) => u.user)
  const days = users[0]?.cells.map((c) => c.date) ?? []
  const lookup = new Map<string, Map<string, GridCell>>()
  for (const u of users) {
    const m = new Map<string, GridCell>()
    for (const c of u.cells) m.set(c.date, c)
    lookup.set(u.user.id, m)
  }
  return { members, days, lookup }
}

function AttendanceGrid({ source }: { source: GridSource }) {
  if (!source.members.length) {
    return <p className="text-sm text-muted py-6 text-center">No team members</p>
  }
  const renderCell = (memberId: string, date: string) => {
    const cell = source.lookup.get(memberId)?.get(date)
    const { label, className } = cellStatusText(cell)
    const hours = cell ? (cell.netMs / 3_600_000).toFixed(1) : '0.0'
    return (
      <span
        title={`${date}: ${hours}h`}
        className={`block text-center text-[11px] whitespace-nowrap ${className}`}
      >
        {label}
      </span>
    )
  }
  return <MemberDayGrid days={source.days} members={source.members} renderCell={renderCell} />
}

const META: Record<AttendanceResult['period'], string> = {
  day: 'Today',
  week: 'This week',
  month: 'This month',
}

export function AttendanceCard({ data }: { data: AttendanceResult }) {
  const bodyClass =
    data.period === 'day' ? 'p-5 max-h-[300px] overflow-y-auto' : 'p-0 overflow-hidden rounded-b-xl'
  return (
    <WidgetCard title="Attendance" meta={META[data.period]} bodyClassName={bodyClass}>
      {data.period === 'day' && <DayRows rows={data.daily.rows} />}
      {data.period === 'week' && (
        <AttendanceGrid
          source={buildGrid(data.weekly.users.map((u) => ({ user: u.user, cells: u.days })))}
        />
      )}
      {data.period === 'month' && (
        <AttendanceGrid
          source={buildGrid(
            data.monthly.users.map((u) => ({
              user: u.user,
              cells: u.heatmap as (TeamMonthlyDay & GridCell)[],
            })),
          )}
        />
      )}
    </WidgetCard>
  )
}
