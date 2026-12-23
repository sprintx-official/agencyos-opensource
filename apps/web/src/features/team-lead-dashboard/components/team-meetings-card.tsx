import { formatTime } from '@/features/meetings/types'
import { WidgetCard } from './widget-card'
import type { MeetingDTO } from '../types'

function endOf(m: MeetingDTO): number {
  return new Date(m.endTime ?? m.startTime).getTime()
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function subline(m: MeetingDTO): string | null {
  if (m.account) return m.account.name
  if (m.attendeeNames.length) {
    const extra = m.attendeeNames.length - 2
    return `with ${m.attendeeNames.slice(0, 2).join(', ')}${extra > 0 ? ` +${extra}` : ''}`
  }
  return null
}

function MeetingRow({ m }: { m: MeetingDTO }) {
  const sub = subline(m)
  return (
    <div className="flex items-center justify-between gap-2 px-5 py-3">
      <div className="min-w-0">
        <p className="text-sm text-ink truncate" title={m.title}>
          {m.title}
        </p>
        {sub && <p className="text-xs text-muted truncate mt-0.5">{sub}</p>}
      </div>
      <div className="shrink-0 text-xs text-muted text-right tabular-nums">
        <p>{shortDate(m.startTime)}</p>
        <p>{formatTime(m.startTime)}</p>
      </div>
    </div>
  )
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return <p className="px-5 pt-4 pb-1.5 text-[13px] font-semibold text-ink">{children}</p>
}

export function TeamMeetingsCard({ items }: { items: MeetingDTO[] }) {
  const now = Date.now()
  const upcoming = items.filter((m) => endOf(m) >= now)
  const done = items.filter((m) => endOf(m) < now).sort((a, b) => endOf(b) - endOf(a))

  return (
    <WidgetCard
      title="Meetings"
      meta={`${items.length}`}
      bodyClassName="p-0 pb-2 max-h-[300px] overflow-y-auto"
    >
      {!items.length ? (
        <p className="text-sm text-muted py-8 text-center">No meetings in this period</p>
      ) : (
        <div>
          {upcoming.length > 0 && (
            <>
              <SectionHeading>Upcoming</SectionHeading>
              <div className="divide-y divide-border">
                {upcoming.map((m) => (
                  <MeetingRow key={m.id} m={m} />
                ))}
              </div>
            </>
          )}
          {done.length > 0 && (
            <>
              <SectionHeading>Completed</SectionHeading>
              <div className="divide-y divide-border">
                {done.map((m) => (
                  <MeetingRow key={m.id} m={m} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </WidgetCard>
  )
}
