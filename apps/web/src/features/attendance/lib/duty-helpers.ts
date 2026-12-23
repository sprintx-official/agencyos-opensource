import type { AttendanceLocation, AttendanceRecordDTO } from '../types'

type DutyState = 'OUT' | 'DUTY' | 'BREAK' | 'CLOSED' | 'LEAVE'

export const DUTY_STATUS: Record<DutyState, { label: string; pill: string; dot: string }> = {
  OUT: { label: 'Not checked in', pill: 'bg-warm text-muted', dot: 'bg-muted' },
  DUTY: { label: 'On duty', pill: 'bg-tag-green text-tag-green-text', dot: 'bg-tag-green-text' },
  BREAK: { label: 'On break', pill: 'bg-tag-amber text-tag-amber-text', dot: 'bg-tag-amber-text' },
  CLOSED: { label: 'Checked out', pill: 'bg-tag-blue text-tag-blue-text', dot: 'bg-tag-blue-text' },
  LEAVE: {
    label: 'On leave',
    pill: 'bg-tag-purple text-tag-purple-text',
    dot: 'bg-tag-purple-text',
  },
}

export function hm(ms: number) {
  const min = Math.max(0, Math.round(ms / 60000))
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}h ${String(m).padStart(2, '0')}m`
}

export function fmtTime(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
}

export function deriveState(rec: AttendanceRecordDTO | null): DutyState {
  if (!rec) return 'OUT'
  if (rec.status === 'ON_LEAVE') {
    // A half-day leave still allows check-in (the API allows resuming a HALF_DAY day).
    return rec.leaveKind === 'HALF_DAY' ? 'OUT' : 'LEAVE'
  }
  if (rec.status === 'CLOSED' || rec.status === 'MISSED_CHECKOUT' || rec.status === 'NO_SHOW')
    return 'CLOSED'
  const onBreak = rec.breaks.some((b) => b.endedAt === null)
  return onBreak ? 'BREAK' : 'DUTY'
}

export function usedLocations(rec: AttendanceRecordDTO | null): AttendanceLocation[] {
  if (!rec) return []
  const seen = new Set<AttendanceLocation>()
  for (const s of rec.segments) seen.add(s.location)
  return Array.from(seen)
}

function locationLabel(loc: AttendanceLocation) {
  return loc === 'OFFICE' ? 'Office' : 'Remote'
}

export function dutyCaption(state: DutyState, record: AttendanceRecordDTO | null): string {
  if (state === 'OUT')
    return record?.leaveKind === 'HALF_DAY'
      ? 'Half-day leave · tap to check in'
      : 'Tap to start your day'
  if (!record) return ''
  if (state === 'DUTY') {
    const locs = usedLocations(record).map(locationLabel).join(' · ')
    return `In ${fmtTime(record.checkedInAt)}${locs ? ` · ${locs}` : ''}`
  }
  if (state === 'BREAK') {
    const open = record.breaks.find((b) => b.endedAt === null)
    return open ? `Since ${fmtTime(open.startedAt)}` : 'On a break'
  }
  if (state === 'CLOSED') {
    return `${fmtTime(record.checkedInAt)} → ${fmtTime(record.checkedOutAt)} · Net ${hm(record.totals.netMs)}`
  }
  if (state === 'LEAVE') {
    return record.leaveReason ? `${record.leaveReason.toLowerCase()} leave` : 'On leave today'
  }
  return ''
}
