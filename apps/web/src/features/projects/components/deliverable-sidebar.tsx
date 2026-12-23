import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router'
import type { DeliverableDetailInfo, ProjectMemberInfo } from '@agencyos/types'
import { platformStyle } from '@/shared/lib/constants'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useMaskCurrency } from '@/shared/components/money'
import { InlineEdit } from './inline-edit'

interface DetailsSidebarProps {
  d: DeliverableDetailInfo
  assignedName: string | null
  onUpdate: (fields: Record<string, unknown>) => void
  members?: ProjectMemberInfo[]
}

export function DetailsSidebar({ d, assignedName, onUpdate, members }: DetailsSidebarProps) {
  const salesChannel = d.salesChannel
  const scPlatform = salesChannel ? platformStyle[salesChannel.platform] : null
  const maskCurrency = useMaskCurrency()

  return (
    <>
      <div className="bg-white border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
            Details
          </h3>
        </div>
        <div className="divide-y divide-border">
          <DetailRow label="Assignee">
            <AssigneeSelect
              assignedName={assignedName}
              assignedToId={d.assignedToId ?? null}
              members={members}
              onSelect={(userId) => onUpdate({ assignedToId: userId })}
            />
          </DetailRow>
          <DetailRow label="Booking Month">
            <InlineDateEdit
              value={d.bookingMonth ? d.bookingMonth.slice(0, 7) : ''}
              type="month"
              displayValue={
                d.bookingMonth
                  ? new Date(d.bookingMonth).toLocaleDateString('en-US', {
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })
                  : null
              }
              placeholder="Not set"
              onSave={(v) => onUpdate({ bookingMonth: v ? `${v}-01T00:00:00.000Z` : null })}
            />
          </DetailRow>
          <DetailRow label="Order Accepted">
            <InlineDateEdit
              value={d.orderAcceptedOn ? d.orderAcceptedOn.slice(0, 10) : ''}
              type="date"
              displayValue={
                d.orderAcceptedOn
                  ? new Date(d.orderAcceptedOn).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })
                  : null
              }
              placeholder="Not set"
              onSave={(v) => onUpdate({ orderAcceptedOn: v ? `${v}T00:00:00.000Z` : null })}
            />
          </DetailRow>
          <DetailRow label="Revisions">
            <span className="text-sm">{d.revisionCount ?? 0}</span>
          </DetailRow>
          <DetailRow label="Tip">
            <InlineEdit
              value={maskCurrency(d.tip, { fallback: '$0' })}
              type="text"
              onSave={(v) => {
                const num = parseFloat(v.replace(/[^0-9.]/g, ''))
                if (!isNaN(num)) onUpdate({ tip: num })
              }}
              className="text-sm"
            />
          </DetailRow>
          <DetailRow label="Order ID">
            <InlineEdit
              value={d.platformOrderId || ''}
              type="text"
              onSave={(v) => onUpdate({ platformOrderId: v || null })}
              className="text-sm font-mono"
            />
          </DetailRow>
        </div>
      </div>

      {salesChannel && (
        <div>
          <p className="text-xs text-muted uppercase tracking-wider mb-2">Sales Channel</p>
          <Link
            to={`/sales-channels/${salesChannel.id}`}
            className="block bg-white border border-border rounded-xl p-4 hover:border-ink/20 transition-colors"
          >
            <p className="text-sm font-medium break-words">{salesChannel.name}</p>
            {scPlatform && (
              <span
                className={`inline-block mt-1.5 text-[10px] px-1.5 py-0.5 rounded-md font-medium ${scPlatform.bg} ${scPlatform.text}`}
              >
                {scPlatform.label}
              </span>
            )}
          </Link>
        </div>
      )}
    </>
  )
}

function AssigneeSelect({
  assignedName,
  assignedToId,
  members,
  onSelect,
}: {
  assignedName: string | null
  assignedToId: string | null
  members?: ProjectMemberInfo[]
  onSelect: (userId: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const assignedAvatarUrl = members?.find((m) => m.userId === assignedToId)?.user?.avatarUrl

  useEffect(() => {
    if (!open) return
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="cursor-pointer hover:bg-warm/60 rounded px-1 -mx-1 transition-colors"
        title="Click to change assignee"
      >
        {assignedName ? (
          <div className="flex items-center gap-2">
            <UserAvatar
              name={assignedName}
              src={assignedAvatarUrl}
              userId={assignedToId ?? undefined}
              size="sm"
            />
            <span className="text-sm">{assignedName}</span>
          </div>
        ) : (
          <span className="text-sm text-muted italic">Unassigned</span>
        )}
      </button>
      {open && members && (
        <div className="absolute top-full mt-1 right-0 z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[180px]">
          <button
            onClick={() => {
              if (assignedToId) onSelect(null)
              setOpen(false)
            }}
            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${!assignedToId ? 'font-medium' : ''}`}
          >
            <span className="text-muted italic">Unassigned</span>
          </button>
          {members.map((m) => {
            const name = m.user ? `${m.user.firstName} ${m.user.lastName}` : m.userId
            return (
              <button
                key={m.userId}
                onClick={() => {
                  if (m.userId !== assignedToId) onSelect(m.userId)
                  setOpen(false)
                }}
                className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${m.userId === assignedToId ? 'font-medium' : ''}`}
              >
                {name}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function InlineDateEdit({
  value,
  type,
  displayValue,
  placeholder,
  onSave,
}: {
  value: string
  type: 'date' | 'month'
  displayValue: string | null
  placeholder: string
  onSave: (value: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  useEffect(() => {
    setDraft(value)
  }, [value])

  function commit() {
    setEditing(false)
    if (draft !== value) onSave(draft)
  }

  if (!editing) {
    return (
      <span
        onClick={() => setEditing(true)}
        className="cursor-pointer hover:bg-warm/60 rounded px-1 -mx-1 transition-colors text-sm"
        title="Click to edit"
      >
        {displayValue || <span className="text-muted italic">{placeholder}</span>}
      </span>
    )
  }

  const Field = type === 'date' ? DateInput : 'input'
  return (
    <Field
      ref={inputRef}
      type={type}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        if (e.key === 'Escape') {
          setDraft(value)
          setEditing(false)
        }
      }}
      className="border border-border rounded px-2 py-0.5 text-sm outline-none focus:border-ink"
    />
  )
}

export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-5 py-2.5 flex items-center justify-between">
      <span className="text-xs text-muted uppercase tracking-wider">{label}</span>
      <div>{children}</div>
    </div>
  )
}
