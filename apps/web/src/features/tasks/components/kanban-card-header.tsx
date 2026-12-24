import { useState } from 'react'
import { Check, ChevronDown, MoreHorizontal, Pencil } from 'lucide-react'
import { stop, type TaskPatch } from './kanban-card-fields'
import type { TaskInfo } from '../types'

interface Props {
  task: TaskInfo
  canEdit: boolean
  expanded: boolean
  onExpand: () => void
  onOpen: () => void
  onSave: (data: TaskPatch) => Promise<unknown>
  onMore?: (x: number, y: number) => void
}

const actionClass =
  'flex h-6 w-6 cursor-pointer items-center justify-center rounded text-muted hover:bg-warm hover:text-ink focus-visible:outline-2 focus-visible:outline-accent'

export function KanbanCardHeader({
  task,
  canEdit,
  expanded,
  onExpand,
  onOpen,
  onSave,
  onMore,
}: Props) {
  const [renaming, setRenaming] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [busy, setBusy] = useState(false)
  const rename = async () => {
    if (!title.trim() || busy) return
    setBusy(true)
    try {
      if (title.trim() !== task.title) await onSave({ title: title.trim() })
      setRenaming(false)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="relative mb-1 min-h-5" onPointerDown={stop}>
      {!renaming && (
        <div
          className="pointer-events-none absolute right-0 top-0 z-10 flex rounded-md border border-border bg-white p-0.5 opacity-0 shadow-sm transition-opacity group-hover/card:pointer-events-auto group-hover/card:opacity-100 group-focus-within/card:pointer-events-auto group-focus-within/card:opacity-100"
          onClick={stop}
          onPointerDown={stop}
        >
          {canEdit && task.status !== 'DONE' && (
            <button
              data-manage="tasks"
              type="button"
              title="Mark complete"
              aria-label="Mark complete"
              className={actionClass}
              onClick={() => void onSave({ status: 'DONE' })}
            >
              <Check size={14} />
            </button>
          )}
          {canEdit && (
            <button
              data-manage="tasks"
              type="button"
              title="Rename"
              aria-label="Rename"
              className={actionClass}
              onClick={() => {
                setTitle(task.title)
                setRenaming(true)
              }}
            >
              <Pencil size={14} />
            </button>
          )}
          <button
            type="button"
            title="Card details"
            aria-label="Card details"
            aria-expanded={expanded}
            className={actionClass}
            onClick={onExpand}
          >
            <ChevronDown size={14} className={expanded ? 'rotate-180' : ''} />
          </button>
          {onMore && (
            <button
              type="button"
              title="More actions"
              aria-label="More actions"
              className={actionClass}
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                onMore(rect.left, rect.bottom + 4)
              }}
            >
              <MoreHorizontal size={14} />
            </button>
          )}
        </div>
      )}
      {renaming ? (
        <input
          data-manage-value="tasks"
          aria-label="Rename task"
          autoFocus
          value={title}
          disabled={busy}
          onChange={(event) => setTitle(event.target.value)}
          onClick={stop}
          onKeyDown={(event) => {
            stop(event)
            if (event.key === 'Enter') void rename()
            if (event.key === 'Escape') setRenaming(false)
          }}
          onBlur={() => setRenaming(false)}
          className="w-full rounded border border-accent bg-white px-1 text-sm leading-5 outline-none"
        />
      ) : (
        <button
          type="button"
          aria-label={`Open task: ${task.title}`}
          onClick={(event) => {
            stop(event)
            onOpen()
          }}
          className="block w-full cursor-pointer break-words text-left text-sm font-medium leading-5 text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
        >
          {task.title}
        </button>
      )}
    </div>
  )
}
