import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AlignLeft, ListChecks, Paperclip, X } from 'lucide-react'
import { FieldMenu } from './kanban-card-primitives'
import { stop, type MenuPosition } from './kanban-card-fields'
import type { TaskInfo } from '../types'

const Description = lazy(() =>
  import('@/features/docs/editor').then(({ DocumentRichEditor }) => ({
    default: DocumentRichEditor,
  })),
)
const readOnly = () => {}

export function KanbanCardContext({ task, onOpen }: { task: TaskInfo; onOpen: () => void }) {
  const trigger = useRef<HTMLButtonElement>(null)
  const restoringFocus = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [position, setPosition] = useState<MenuPosition | null>(null)
  const [pinned, setPinned] = useState(false)
  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current)
  }
  useEffect(() => () => clearTimer(), [])
  const close = () => {
    restoringFocus.current = true
    queueMicrotask(() => {
      restoringFocus.current = false
    })
    clearTimer()
    setPosition(null)
    setPinned(false)
  }
  const show = () => {
    clearTimer()
    const rect = trigger.current?.getBoundingClientRect()
    if (!rect) return
    const width = Math.min(560, window.innerWidth - 24)
    const height = Math.min(560, window.innerHeight * 0.65)
    setPosition({
      left: Math.max(12, Math.min(rect.right + 8, window.innerWidth - width - 12)),
      top: Math.max(12, Math.min(rect.top, window.innerHeight - height - 12)),
    })
  }
  const hover = () => {
    clearTimer()
    if (!position) timer.current = setTimeout(show, 3000)
  }
  const leave = () => {
    clearTimer()
    if (!pinned) timer.current = setTimeout(close, 150)
  }
  if (!task.description && !task.attachments?.length && !task.checklistItems?.length) return null
  return (
    <div
      className="mb-1 flex h-6 items-center gap-2 text-xs text-muted"
      onPointerDown={stop}
      onClick={stop}
    >
      {task.description && (
        <>
          <button
            ref={trigger}
            type="button"
            aria-label="Show description"
            aria-expanded={!!position}
            title="Description"
            onMouseEnter={hover}
            onMouseLeave={leave}
            onFocus={() => {
              if (!restoringFocus.current && trigger.current?.matches(':focus-visible')) show()
            }}
            onKeyDown={(event) => {
              stop(event)
              if (event.key === 'Escape') close()
            }}
            onClick={() => {
              if (pinned) close()
              else {
                show()
                setPinned(true)
              }
            }}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-warm hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            <AlignLeft size={14} />
          </button>
          {position && (
            <FieldMenu
              position={position}
              trigger={trigger.current}
              onClose={close}
              label="Task description"
              autoFocus={pinned}
            >
              <div
                onMouseEnter={clearTimer}
                onMouseLeave={leave}
                className="relative max-h-[65vh] w-[560px] max-w-[calc(100vw-36px)] overflow-auto p-3 text-sm text-ink"
              >
                <button
                  type="button"
                  aria-label="Close description"
                  onClick={close}
                  className="absolute right-1 top-1 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded text-muted hover:bg-warm"
                >
                  <X size={14} />
                </button>
                <Suspense
                  fallback={
                    <p role="status" className="p-3 text-muted">
                      Loading description…
                    </p>
                  }
                >
                  <Description
                    content={task.description}
                    onChange={readOnly}
                    editable={false}
                    minHeight="0px"
                  />
                </Suspense>
              </div>
            </FieldMenu>
          )}
        </>
      )}
      {!!task.attachments?.length && (
        <button
          type="button"
          aria-label="Open task attachments"
          title="Attachments"
          onClick={onOpen}
          className="flex h-6 cursor-pointer items-center gap-1 rounded px-1 hover:bg-warm hover:text-ink"
        >
          <Paperclip size={14} />
          {task.attachments.length}
        </button>
      )}
      {!!task.checklistItems?.length && (
        <button
          type="button"
          aria-label="Open task checklist"
          title="Checklist"
          onClick={onOpen}
          className="flex h-6 cursor-pointer items-center gap-1 rounded px-1 hover:bg-warm hover:text-ink"
        >
          <ListChecks size={14} />
          {task.checklistItems.filter((item) => item.isCompleted).length}/
          {task.checklistItems.length}
        </button>
      )}
    </div>
  )
}
