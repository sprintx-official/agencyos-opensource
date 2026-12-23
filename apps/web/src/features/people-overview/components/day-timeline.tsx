import type { AttendanceRecordDTO } from '@agencyos/types'

function ms(iso: string | null): number | null {
  return iso ? new Date(iso).getTime() : null
}

function floorHour(t: number): number {
  const d = new Date(t)
  d.setMinutes(0, 0, 0)
  return d.getTime()
}

function ceilHour(t: number): number {
  const d = new Date(t)
  if (d.getMinutes() || d.getSeconds() || d.getMilliseconds()) d.setHours(d.getHours() + 1)
  d.setMinutes(0, 0, 0)
  return d.getTime()
}

function label(t: number): string {
  return new Date(t).toLocaleTimeString([], { hour: 'numeric', hour12: true }).replace(' ', '')
}

function clock(t: number): string {
  return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
}

export function DayTimeline({ record }: { record: AttendanceRecordDTO }) {
  const checkIn = ms(record.checkedInAt)
  const checkOut = ms(record.checkedOutAt)

  const ends: number[] = []
  for (const s of record.segments) {
    const e = ms(s.endedAt)
    if (e !== null) ends.push(e)
  }
  for (const b of record.breaks) {
    const e = ms(b.endedAt)
    if (e !== null) ends.push(e)
  }
  if (checkOut !== null) ends.push(checkOut)

  const starts: number[] = []
  for (const s of record.segments) {
    const st = ms(s.startedAt)
    if (st !== null) starts.push(st)
  }
  if (checkIn !== null) starts.push(checkIn)

  if (starts.length === 0) return null

  const rawStart = Math.min(...starts)
  const rawEnd = ends.length ? Math.max(...ends) : rawStart + 8 * 3_600_000
  const domainStart = floorHour(rawStart)
  const domainEnd = ceilHour(Math.max(rawEnd, rawStart + 3_600_000))
  const span = domainEnd - domainStart

  const pct = (t: number) => ((t - domainStart) / span) * 100

  const spanHours = span / 3_600_000
  const step = spanHours <= 6 ? 1 : spanHours <= 11 ? 2 : 3
  const ticks: number[] = []
  for (let t = domainStart; t <= domainEnd; t += step * 3_600_000) ticks.push(t)

  const openEnd = domainEnd

  return (
    <div className="mt-3">
      <div className="relative h-8 rounded-lg bg-warm/70 overflow-hidden ring-1 ring-border">
        {ticks.map((t) => (
          <div
            key={`grid-${t}`}
            className="absolute inset-y-0 w-px bg-border/60"
            style={{ left: `${pct(t)}%` }}
          />
        ))}
        {record.segments.map((s) => {
          const st = ms(s.startedAt)
          if (st === null) return null
          const en = ms(s.endedAt) ?? openEnd
          const left = pct(st)
          const width = Math.max(pct(en) - left, 1)
          const open = s.endedAt === null
          return (
            <div
              key={s.id}
              className={`absolute top-1 bottom-1 rounded ${
                s.location === 'OFFICE' ? 'bg-emerald-500' : 'bg-indigo-400'
              } ${open ? 'opacity-70 border-r-2 border-dashed border-white/70' : ''}`}
              style={{ left: `${left}%`, width: `${width}%` }}
              title={`${s.location === 'OFFICE' ? 'Office' : 'Remote'} · ${clock(st)} → ${
                open ? 'open' : clock(en)
              }`}
            />
          )
        })}
        {record.breaks.map((b) => {
          const st = ms(b.startedAt)
          const en = ms(b.endedAt)
          if (st === null || en === null) return null
          const left = pct(st)
          const width = Math.max(pct(en) - left, 0.8)
          return (
            <div
              key={b.id}
              className="absolute top-1 bottom-1 rounded bg-amber-400/90"
              style={{ left: `${left}%`, width: `${width}%` }}
              title={`Break · ${clock(st)} → ${clock(en)}`}
            />
          )
        })}
      </div>

      <div className="relative h-4 mt-1">
        {ticks.map((t, i) => (
          <span
            key={`tick-${t}`}
            className={`absolute text-[9.5px] tabular-nums text-muted/70 ${
              i === 0 ? '' : i === ticks.length - 1 ? '-translate-x-full' : '-translate-x-1/2'
            }`}
            style={{ left: `${pct(t)}%` }}
          >
            {label(t)}
          </span>
        ))}
      </div>

      <div className="flex items-center gap-3 mt-2 text-[10px] text-muted">
        <Swatch cls="bg-emerald-500" label="Office" />
        <Swatch cls="bg-indigo-400" label="Remote" />
        <Swatch cls="bg-amber-400" label="Break" />
      </div>
    </div>
  )
}

function Swatch({ cls, label }: { cls: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`w-2.5 h-2 rounded-sm ${cls}`} />
      {label}
    </span>
  )
}
