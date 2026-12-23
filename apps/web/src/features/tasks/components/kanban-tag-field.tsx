import { toast } from 'sonner'
import type { TaskInfo } from '../types'
import { removeTaskTag } from '../api'
import { MetaRow } from './kanban-card-primitives'
import { TagPicker } from './tag-picker'
import { stop, type MenuPosition } from './kanban-card-fields'

interface Props {
  task: TaskInfo
  canEdit: boolean
  open: boolean
  position: MenuPosition | null
  onActivate: (event: React.MouseEvent | React.KeyboardEvent) => void
  onOpenChange: (open: boolean, trigger?: HTMLButtonElement) => void
  onTagsChanged: () => void
}

export function KanbanTagField({
  task,
  canEdit,
  open,
  position,
  onActivate,
  onOpenChange,
  onTagsChanged,
}: Props) {
  const remove = async (tagId: string, event: React.MouseEvent) => {
    stop(event)
    try {
      await removeTaskTag(task.id, tagId)
      onTagsChanged()
    } catch {
      toast.error('Failed to remove tag')
    }
  }
  return (
    <MetaRow
      field="tags"
      label="Tags"
      editable={canEdit}
      onActivate={canEdit ? onActivate : undefined}
    >
      <div className="flex min-w-0 items-center gap-1 overflow-hidden">
        {(task.tags ?? []).slice(0, 2).map(({ tag, tagId }) => (
          <span
            key={tagId}
            data-task-tag
            className="inline-flex h-5 min-w-0 max-w-[100px] items-center gap-1 rounded px-1.5 text-xs font-medium"
            style={{ background: `${tag.color}20`, color: tag.color }}
          >
            <span className="truncate">{tag.name}</span>
            {canEdit && (
              <button
                type="button"
                aria-label={`Remove ${tag.name} tag`}
                onClick={(event) => void remove(tagId, event)}
                className="cursor-pointer text-[11px] leading-none opacity-60 hover:opacity-100"
              >
                ×
              </button>
            )}
          </span>
        ))}
        {(task.tags?.length ?? 0) > 2 && (
          <span className="shrink-0 text-xs text-muted">+{task.tags!.length - 2}</span>
        )}
        {canEdit && (
          <span className="shrink-0" onPointerDown={stop}>
            <TagPicker
              task={task}
              onTagsChanged={onTagsChanged}
              open={open}
              position={position}
              onOpenChange={onOpenChange}
            />
          </span>
        )}
      </div>
    </MetaRow>
  )
}
