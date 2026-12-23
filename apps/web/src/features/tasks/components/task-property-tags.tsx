import { Tag, X } from 'lucide-react'
import { TagPicker } from './tag-picker'
import type { TaskInfo } from '../types'

export function TaskPropertyTags({
  task,
  canEdit,
  inlineOnDesktop,
  onRemove,
  onTagsChanged,
}: {
  task: TaskInfo
  canEdit: boolean
  inlineOnDesktop: boolean
  onRemove: (id: string) => void
  onTagsChanged: () => void
}) {
  return (
    <div
      data-testid="task-tags-property"
      className={`border-t border-border py-3 ${inlineOnDesktop ? 'lg:col-start-2 lg:row-start-4 lg:border-t-0 lg:py-0' : ''}`}
    >
      <span className="mb-2 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted lg:hidden">
        Tags
      </span>
      <div
        className={`flex items-center justify-between py-1 lg:-ml-2 lg:min-h-[34px] lg:justify-start lg:gap-2.5 lg:rounded-lg lg:px-2 lg:py-0 lg:hover:bg-surface flex-wrap lg:flex-nowrap`}
      >
        <span className="hidden lg:inline-flex">
          <span
            data-testid="task-property-label"
            className="inline-flex items-center text-xs text-muted lg:w-[118px] lg:flex-none lg:gap-1.5"
          >
            <Tag className="hidden size-3.5 opacity-80 lg:block" />
            Tags
          </span>
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {(task.tags ?? []).map((taskTag) => (
            <span
              key={taskTag.tagId}
              className="group inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium"
              style={{
                background: `${taskTag.tag.color}18`,
                color: taskTag.tag.color,
              }}
            >
              {taskTag.tag.name}
              {canEdit ? (
                <button
                  type="button"
                  aria-label={`Remove ${taskTag.tag.name} tag`}
                  onClick={() => onRemove(taskTag.tagId)}
                  className="grid size-3.5 cursor-pointer place-items-center rounded opacity-0 transition-opacity hover:bg-black/5 group-hover:opacity-100 group-focus-within:opacity-100"
                >
                  <X className="size-2.5" />
                </button>
              ) : null}
            </span>
          ))}
          {canEdit ? <TagPicker property task={task} onTagsChanged={onTagsChanged} /> : null}
        </div>
      </div>
    </div>
  )
}
