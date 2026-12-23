import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { UserAvatar } from '@/shared/components/user-avatar'
import { formatDate } from '@/shared/lib/format'
import { daysUntil } from '@/shared/components/checklist/helpers'
import { useTeamBlockers } from '../hooks/use-team-widgets'
import type { BlockerDTO, ListStatus, ScopeArgs } from '../types'
import { PopoverSelect } from './popover-select'
import { RowsSkeleton } from './skeletons'

const STATUS: Record<string, { label: string; className: string }> = {
  PENDING: { label: 'Pending', className: 'bg-tag-amber text-tag-amber-text' },
  IN_PROGRESS: { label: 'In Progress', className: 'bg-tag-blue text-tag-blue-text' },
  RESOLVED: { label: 'Resolved', className: 'bg-tag-green text-tag-green-text' },
}

const FILTERS: { id: ListStatus; label: string }[] = [
  { id: 'active', label: 'Unresolved' },
  { id: 'completed', label: 'Resolved' },
  { id: 'all', label: 'All' },
]

function dueDotClass(dueDate: string): string {
  const days = daysUntil(dueDate)
  if (days < 0) return 'bg-tag-red-text'
  if (days <= 2) return 'bg-tag-amber-text'
  return 'bg-tag-green-text'
}

function BlockerRow({ blocker, onOpen }: { blocker: BlockerDTO; onOpen: (id: string) => void }) {
  const stat = STATUS[blocker.status] ?? STATUS.PENDING
  return (
    <button
      type="button"
      onClick={() => onOpen(blocker.id)}
      className="w-full text-left px-5 py-3 hover:bg-warm/50 transition-colors"
    >
      <p className="text-sm font-medium text-ink truncate" title={blocker.title}>
        {blocker.title}
      </p>
      <span className="flex flex-wrap items-center gap-1.5 mt-1">
        <span
          className={`inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full ${stat.className}`}
        >
          {stat.label}
        </span>
        {blocker.blockerFrom && (
          <span className="text-[11px] text-muted truncate">from {blocker.blockerFrom}</span>
        )}
      </span>
      <div className="flex items-center justify-between gap-2 mt-2">
        <span className="flex items-center gap-1.5 min-w-0">
          <UserAvatar
            name={`${blocker.assignee.firstName} ${blocker.assignee.lastName}`}
            src={blocker.assignee.avatarUrl}
            userId={blocker.assignee.id}
            size="xs"
          />
          <span className="text-[11px] text-muted truncate">
            {blocker.assignee.firstName} {blocker.assignee.lastName}
          </span>
        </span>
        {blocker.dueDate && (
          <span className="flex items-center gap-1.5 shrink-0 text-[11px] text-muted">
            <span className={`w-1.5 h-1.5 rounded-full ${dueDotClass(blocker.dueDate)}`} />
            {formatDate(blocker.dueDate)}
          </span>
        )}
      </div>
      {blocker.project && (
        <p className="text-[11px] text-muted mt-1 truncate" title={blocker.project.name}>
          {blocker.project.name}
        </p>
      )}
    </button>
  )
}

export function TeamBlockersCard({
  scope,
  className = '',
}: {
  scope: ScopeArgs
  className?: string
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [status, setStatus] = useState<ListStatus>('active')
  const { data, isLoading } = useTeamBlockers(scope, status)
  const items = data ?? []

  const openBlocker = (id: string) =>
    navigate(`/blockers/${id}`, { state: { backgroundLocation: location } })

  return (
    <div className={`bg-white border border-border rounded-xl flex flex-col min-h-0 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border">
        <h2 className="text-sm font-semibold text-ink">Team blockers · {items.length}</h2>
        <PopoverSelect
          ariaLabel="Filter blockers by status"
          value={status}
          options={FILTERS}
          onChange={(id) => setStatus(id as ListStatus)}
          searchable={false}
        />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto max-h-[560px] lg:max-h-none">
        {isLoading ? (
          <div className="p-5">
            <RowsSkeleton rows={4} />
          </div>
        ) : !items.length ? (
          <p className="text-sm text-muted py-8 text-center">No blockers in this period</p>
        ) : (
          <div className="divide-y divide-border">
            {items.map((blocker) => (
              <BlockerRow key={blocker.id} blocker={blocker} onOpen={openBlocker} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
