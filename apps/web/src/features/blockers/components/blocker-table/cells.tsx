import { useState } from 'react'
import type { BlockerInfo } from '@agencyos/types'
import { UserAvatar } from '@/shared/components/user-avatar'
import { formatDate } from '@/shared/lib/format'
import { BLOCKER_STATUS_BADGE, dueDateUrgency } from '../../blockers.utils'

export function EditWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full" onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  )
}

const dash = () => <span className="text-muted">—</span>

export function TitleDisplayCell({ blocker }: { blocker: BlockerInfo }) {
  const isResolved = blocker.status === 'RESOLVED'
  return (
    <div
      className={`text-sm font-medium truncate ${
        isResolved ? 'line-through text-muted' : 'text-ink'
      }`}
    >
      {blocker.title?.trim() || blocker.description?.trim() || ''}
    </div>
  )
}

export function StatusDisplayCell({ blocker }: { blocker: BlockerInfo }) {
  const badge = BLOCKER_STATUS_BADGE[blocker.status]
  return (
    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${badge.bg} ${badge.text}`}>
      {badge.label}
    </span>
  )
}

export function DueDateDisplayCell({ blocker }: { blocker: BlockerInfo }) {
  if (!blocker.dueDate) return dash()
  const urgency = dueDateUrgency(blocker.dueDate)
  return (
    <span className={`flex items-center gap-1 text-sm ${urgency.className}`}>
      {urgency.label && (
        <span
          className={`inline-block w-1.5 h-1.5 rounded-full ${
            urgency.className.includes('red') ? 'bg-tag-red-text' : 'bg-tag-amber-text'
          }`}
        />
      )}
      {formatDate(blocker.dueDate)}
    </span>
  )
}

export function AssigneeDisplayCell({ blocker }: { blocker: BlockerInfo }) {
  const a = blocker.assignedTo
  if (!a) return dash()
  const name = `${a.firstName} ${a.lastName}`.trim()
  return (
    <div className="flex items-center gap-2 min-w-0">
      <UserAvatar name={name} src={a.avatarUrl} size="sm" />
      <div className="truncate text-sm text-ink">{name}</div>
    </div>
  )
}

export function ProjectDisplayCell({ blocker }: { blocker: BlockerInfo }) {
  return blocker.project ? (
    <div className="text-sm text-ink truncate">{blocker.project.name}</div>
  ) : (
    dash()
  )
}

export function AccountDisplayCell({ blocker }: { blocker: BlockerInfo }) {
  return blocker.account ? (
    <div className="text-sm text-ink truncate">{blocker.account.name}</div>
  ) : (
    dash()
  )
}

export function CausedByDisplayCell({ blocker }: { blocker: BlockerInfo }) {
  return blocker.blockerFrom ? (
    <div className="text-sm text-ink truncate">{blocker.blockerFrom}</div>
  ) : (
    dash()
  )
}

export function CreatedAtDisplayCell({ blocker }: { blocker: BlockerInfo }) {
  return <span className="text-sm text-muted">{formatDate(blocker.createdAt)}</span>
}

export function ActionsCell({
  blocker,
  isEditable,
  canDelete,
  onEdit,
  onDelete,
}: {
  blocker: BlockerInfo
  isEditable: boolean
  canDelete: boolean
  onEdit: (b: BlockerInfo) => void
  onDelete: (id: string) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!isEditable && !canDelete) {
    return <div />
  }

  if (confirmDelete) {
    return (
      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => {
            onDelete(blocker.id)
            setConfirmDelete(false)
          }}
          className="p-1 rounded text-white bg-red-500 hover:bg-red-600 transition-colors"
          aria-label="Confirm delete"
          title="Confirm delete"
        >
          <svg
            width={14}
            height={14}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setConfirmDelete(false)}
          className="p-1 rounded text-muted hover:text-ink hover:bg-warm/50 transition-colors"
          aria-label="Cancel"
          title="Cancel"
        >
          <svg
            width={14}
            height={14}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      {isEditable && (
        <button
          data-manage="blockers"
          type="button"
          onClick={() => onEdit(blocker)}
          className="p-1 rounded text-muted hover:text-ink hover:bg-warm/50 transition-colors"
          aria-label="Edit"
          title="Edit"
        >
          <svg
            width={14}
            height={14}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      )}
      {canDelete && (
        <button
          data-manage="blockers"
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="p-1 rounded text-muted hover:text-red-600 hover:bg-red-50 transition-colors"
          aria-label="Delete"
          title="Delete"
        >
          <svg
            width={14}
            height={14}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
        </button>
      )}
    </div>
  )
}
