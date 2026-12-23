import type { TaskCollaborator } from '../collaboration/task-collaboration-types'
import type { TaskTitleConflictState } from '../collaboration/use-task-title-conflict'

export function TaskTitleEditor({
  title,
  onTitleChange,
  canEdit,
  conflict,
  collaborator,
}: {
  title: string
  onTitleChange: (title: string) => void
  canEdit: boolean
  conflict?: TaskTitleConflictState
  collaborator?: TaskCollaborator
}) {
  const value = conflict?.draft ?? title

  return (
    <div>
      <div className="flex items-start gap-2">
        <input
          aria-label="Task title"
          value={value}
          onFocus={conflict?.onFocus}
          onChange={(event) =>
            conflict ? conflict.onChange(event.target.value) : onTitleChange(event.target.value)
          }
          onBlur={() => {
            if (!conflict) return
            conflict.onBlur()
            if (!conflict.conflicted) onTitleChange(conflict.draft)
          }}
          readOnly={!canEdit}
          className="min-w-0 flex-1 border-none bg-transparent font-serif text-[28px] font-normal leading-[1.15] text-ink outline-none placeholder:text-muted sm:text-[32px]"
          placeholder="Task title..."
        />
        {collaborator ? (
          <span className="mt-1 inline-flex max-w-40 items-center gap-1.5 rounded-full bg-warm px-2 py-1 text-[10px] text-ink">
            <span className="size-2 rounded-full" style={{ backgroundColor: collaborator.color }} />
            <span className="truncate">{collaborator.name}</span>
          </span>
        ) : null}
      </div>
      {conflict?.conflicted && conflict.latest ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-tag-amber-text/25 bg-tag-amber/45 px-3 py-2 text-xs text-ink">
          <span className="min-w-0 flex-1 truncate">
            Latest title: <strong>{conflict.latest}</strong>
          </span>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onTitleChange(conflict.keepMine())}
            className="cursor-pointer rounded-md border border-border bg-white px-2 py-1 font-medium"
          >
            Keep mine
          </button>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => conflict.useLatest()}
            className="cursor-pointer rounded-md bg-ink px-2 py-1 font-medium text-white"
          >
            Use latest
          </button>
        </div>
      ) : null}
    </div>
  )
}
