import { taskPropertyControl } from './task-property-styles'
import { useId, useRef, useState } from 'react'
import type { TaskType } from '@agencyos/types'
import { useClickOutside } from '@/shared/hooks/use-click-outside'

const taskTypes: Array<{ id: TaskType; label: string }> = [
  { id: 'TASK', label: 'Task' },
  { id: 'BUG', label: 'Bug' },
  { id: 'CLIENT_REQUEST', label: 'Client request' },
]

export function TaskTypeSelect({
  type,
  isDraft,
  onChange,
  property = false,
  disabled = false,
}: {
  type: TaskType
  isDraft: boolean
  property?: boolean
  disabled?: boolean
  onChange: (value: TaskType) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const menuId = useId()
  useClickOutside(ref, () => setOpen(false))

  const label = taskTypes.find((taskType) => taskType.id === type)?.label ?? type
  const buttonClass = property
    ? `${taskPropertyControl} text-left text-muted`
    : isDraft
      ? 'inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-white px-2 py-1 text-xs font-medium text-ink shadow-sm transition-colors hover:bg-warm'
      : 'cursor-pointer border-none bg-transparent text-xs text-muted transition-opacity hover:opacity-70'

  return (
    <div ref={ref} className={`relative inline-flex ${property ? 'min-w-0 flex-1' : ''}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
        className={buttonClass}
      >
        {isDraft ? `Type: ${label}` : label}
        {isDraft && <span aria-hidden="true">▾</span>}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Task type"
          className="absolute left-0 top-full z-50 mt-1 min-w-[140px] rounded-lg border border-border bg-white py-1 shadow-lg"
        >
          {taskTypes.map((taskType) => (
            <button
              key={taskType.id}
              type="button"
              role="menuitem"
              onClick={() => {
                onChange(taskType.id)
                setOpen(false)
              }}
              className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-xs text-ink transition-colors hover:bg-warm"
            >
              {taskType.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
