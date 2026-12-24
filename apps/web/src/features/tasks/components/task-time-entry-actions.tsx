import { Pencil, Trash2 } from 'lucide-react'

interface TaskTimeEntryActionsProps {
  onEdit: () => void
  onDelete: () => void
}

export function TaskTimeEntryActions({ onEdit, onDelete }: TaskTimeEntryActionsProps) {
  return (
    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
      <button
        data-manage="tasks"
        type="button"
        title="Edit time entry"
        onClick={onEdit}
        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-warm hover:text-ink"
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
      <button
        data-manage="tasks"
        type="button"
        title="Delete time entry"
        onClick={onDelete}
        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-tag-red hover:text-tag-red-text"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
