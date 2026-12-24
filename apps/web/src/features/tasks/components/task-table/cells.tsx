import { useState } from 'react'
import type { TaskInfo } from '@agencyos/types'

export function RecurringIcon() {
  return (
    <svg
      className="w-3.5 h-3.5 text-muted shrink-0"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-label="Recurring"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
      />
    </svg>
  )
}

export function EditWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full" onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  )
}

export function ActionsCell({
  task,
  isEditable,
  canDelete,
  onEdit,
  onDelete,
}: {
  task: TaskInfo
  isEditable: boolean
  canDelete: boolean
  onEdit: (t: TaskInfo) => void
  onDelete: (id: string) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!isEditable && !canDelete) {
    return <div className="w-full" />
  }

  if (confirmDelete) {
    return (
      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <button
          data-manage="tasks"
          type="button"
          onClick={() => {
            onDelete(task.id)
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
          data-manage="tasks"
          type="button"
          onClick={() => onEdit(task)}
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
          data-manage="tasks"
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
