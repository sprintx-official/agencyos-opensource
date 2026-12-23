import { UserAvatar } from '@/shared/components/user-avatar'
import type { AssetAssignmentDTO } from '../types'
import { CONDITION_LABEL, formatDate } from './asset-helpers'

const monthShort = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short' })
const dayNum = (iso: string) => String(new Date(iso).getDate()).padStart(2, '0')

function NoteLine({ kind, text }: { kind: 'assign' | 'return'; text: string }) {
  const isAssign = kind === 'assign'
  return (
    <div
      className={`flex items-start gap-2 pl-2.5 border-l-2 ${isAssign ? 'border-tag-blue-text/40' : 'border-muted/30'}`}
    >
      <span
        className={`mt-px text-[9px] font-semibold uppercase tracking-wide shrink-0 w-16 ${isAssign ? 'text-tag-blue-text' : 'text-muted'}`}
      >
        {isAssign ? 'Assign note' : 'Return note'}
      </span>
      <span className="text-[12px] text-muted/90 italic leading-snug">“{text}”</span>
    </div>
  )
}

function TimelineEntry({ a, isLast }: { a: AssetAssignmentDTO; isLast: boolean }) {
  const active = !a.returnedAt
  const span = `${formatDate(a.assignedAt)} → ${a.returnedAt ? formatDate(a.returnedAt) : 'present'}`
  return (
    <div className="relative grid grid-cols-[3rem_1fr] gap-4 pb-5 last:pb-0">
      {!isLast && (
        <span
          className={`absolute left-5.75 top-15 bottom-0 w-0.5 rounded ${active ? 'bg-tag-blue-text/35' : 'bg-tag-green-text/30'}`}
        />
      )}
      <div className="flex flex-col items-center">
        <span className="text-[10px] font-bold uppercase tracking-wide text-muted/70 mb-1">
          {monthShort(a.assignedAt)}
        </span>
        <span
          className={`relative z-10 w-11 h-11 rounded-full grid place-items-center text-sm font-bold tabular-nums ${active ? 'bg-tag-blue-text text-white' : 'bg-tag-green border border-tag-green-text text-tag-green-text'}`}
        >
          {dayNum(a.assignedAt)}
        </span>
      </div>

      <div
        className={`rounded-xl border px-4 py-3.5 ${active ? 'border-tag-blue-text/25 bg-tag-blue/15' : 'border-border bg-white'}`}
      >
        <div className="flex items-center gap-2.5">
          <UserAvatar name={a.userName ?? '—'} src={a.userAvatarUrl} size="xs" />
          <span className="text-sm font-semibold text-ink">{a.userName ?? 'Unknown'}</span>
          <span className="flex-1" />
          <span
            className={`text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full ${active ? 'bg-tag-blue text-tag-blue-text' : 'bg-warm text-muted'}`}
          >
            {active ? 'Active' : 'Returned'}
          </span>
        </div>

        <div className="text-xs text-muted tabular-nums mt-1.5">{span}</div>

        <div className="text-[11.5px] text-muted mt-2">
          Assigned by <b className="text-ink font-medium">{a.assignedByName ?? '—'}</b>
          {a.returnedByName && (
            <>
              {' '}
              · Returned to <b className="text-ink font-medium">{a.returnedByName}</b>
            </>
          )}
          {a.returnCondition && (
            <span className="ml-1.5 inline-flex items-center rounded px-1.5 py-0.5 text-[10.5px] font-semibold bg-tag-green text-tag-green-text">
              {CONDITION_LABEL[a.returnCondition]}
            </span>
          )}
        </div>

        {(a.assignNote || a.returnNote) && (
          <div className="mt-2.5 space-y-1.5">
            {a.assignNote && <NoteLine kind="assign" text={a.assignNote} />}
            {a.returnNote && <NoteLine kind="return" text={a.returnNote} />}
          </div>
        )}
      </div>
    </div>
  )
}

export function AssetHistoryTimeline({ assignments }: { assignments: AssetAssignmentDTO[] }) {
  if (assignments.length === 0) {
    return <p className="text-sm text-muted/80 py-4">No assignment history yet.</p>
  }
  const active = assignments.find((a) => !a.returnedAt) ?? null
  const past = assignments.filter((a) => a.returnedAt)
  return (
    <div>
      {active && <TimelineEntry a={active} isLast={past.length === 0} />}
      {past.length > 0 && (
        <div className="flex items-center gap-3 mt-1 mb-4">
          <span className="text-[10.5px] font-bold uppercase tracking-wide text-muted/70">
            Past holders · {past.length}
          </span>
          <span className="flex-1 border-t border-border" />
        </div>
      )}
      {past.map((a, i) => (
        <TimelineEntry key={a.id} a={a} isLast={i === past.length - 1} />
      ))}
    </div>
  )
}
