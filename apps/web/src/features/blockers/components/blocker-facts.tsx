import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useRef, useState } from 'react'
import { CalendarClock, CalendarDays, Megaphone, UserRound } from 'lucide-react'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { dueDateUrgency } from '../blockers.utils'
import type { BlockerInfo, UserInfo } from '../types'

interface BlockerFactsProps {
  blocker: BlockerInfo
  users: UserInfo[]
  onFieldChange: (key: string, value: unknown) => void
  canEdit: boolean
}

function formatDateLong(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const CARD_BASE =
  'rounded-xl border px-3.5 py-2.5 flex flex-col gap-1.5 min-w-0 transition-colors text-left w-full'
const LABEL =
  'text-[10px] font-semibold uppercase tracking-[0.08em] text-muted flex items-center gap-1'
const VALUE = 'text-[13px] font-medium text-ink truncate'
const NEUTRAL = 'border-border bg-surface'
const DANGER = 'border-tag-red-text/25 bg-tag-red'
const EDITABLE = 'hover:border-ink/30 cursor-pointer'

function FactCard({
  label,
  icon,
  children,
}: {
  label: string
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className={`${CARD_BASE} ${NEUTRAL}`}>
      <span className={LABEL}>
        {icon}
        {label}
      </span>
      {children}
    </div>
  )
}

function AssigneeCard({
  blocker,
  users,
  onChange,
  canEdit,
}: {
  blocker: BlockerInfo
  users: UserInfo[]
  onChange: (v: string) => void
  canEdit: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))

  const assignee = blocker.assignedTo
  const name = assignee ? `${assignee.firstName} ${assignee.lastName}` : 'Unassigned'

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={!canEdit}
        onClick={() => canEdit && setOpen((o) => !o)}
        className={`${CARD_BASE} ${NEUTRAL} ${canEdit ? EDITABLE : 'cursor-default'}`}
      >
        <span className={LABEL}>
          <UserRound className="w-3 h-3" aria-hidden="true" />
          Assignee
        </span>
        <span className="flex items-center gap-1.5 min-w-0">
          <UserAvatar name={name} src={assignee?.avatarUrl} size="sm" />
          <span className={VALUE}>{name}</span>
        </span>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 left-0 right-0 max-h-56 overflow-auto bg-white border border-border rounded-lg shadow-lg py-1">
          {users
            .filter((u) => u.status === 'ACTIVE')
            .map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  onChange(u.id)
                  setOpen(false)
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors text-left"
              >
                <UserAvatar name={`${u.firstName} ${u.lastName}`} src={u.avatarUrl} size="sm" />
                {u.firstName} {u.lastName}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}

function DueDateCard({
  value,
  onChange,
  canEdit,
}: {
  value: string | null
  onChange: (v: string | null) => void
  canEdit: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const urgency = dueDateUrgency(value)
  const danger = urgency.label === 'overdue'

  return (
    <div className="relative">
      <button
        type="button"
        disabled={!canEdit}
        onClick={() => canEdit && inputRef.current?.click()}
        className={`${CARD_BASE} ${danger ? DANGER : NEUTRAL} ${canEdit ? EDITABLE : 'cursor-default'}`}
      >
        <span className={LABEL}>
          <CalendarDays className="w-3 h-3" aria-hidden="true" />
          Due date
        </span>
        <span
          className={`text-[13px] font-medium truncate ${value ? urgency.className : 'text-muted'}`}
        >
          {value ? formatDateLong(value) : 'No due date'}
          {urgency.label && (
            <span className="ml-1.5 text-[10px] uppercase opacity-80">{urgency.label}</span>
          )}
        </span>
      </button>
      <DateInput
        ref={inputRef}
        type="date"
        value={value ? value.slice(0, 10) : ''}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={!canEdit}
        tabIndex={-1}
        className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
      />
    </div>
  )
}

export function BlockerFacts({ blocker, users, onFieldChange, canEdit }: BlockerFactsProps) {
  const reporter = blocker.assignedBy
  const reporterName = reporter ? `${reporter.firstName} ${reporter.lastName}` : 'Unknown'

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <AssigneeCard
        blocker={blocker}
        users={users}
        onChange={(v) => onFieldChange('assignedToId', v)}
        canEdit={canEdit}
      />
      <DueDateCard
        value={blocker.dueDate}
        onChange={(v) => onFieldChange('dueDate', v)}
        canEdit={canEdit}
      />
      <FactCard label="Reported by" icon={<Megaphone className="w-3 h-3" aria-hidden="true" />}>
        <span className="flex items-center gap-1.5 min-w-0">
          <UserAvatar name={reporterName} src={reporter?.avatarUrl} size="sm" />
          <span className={VALUE}>{reporterName}</span>
        </span>
      </FactCard>
      <FactCard label="Reported" icon={<CalendarClock className="w-3 h-3" aria-hidden="true" />}>
        <span className={VALUE}>{formatDateLong(blocker.createdAt)}</span>
      </FactCard>
    </div>
  )
}
