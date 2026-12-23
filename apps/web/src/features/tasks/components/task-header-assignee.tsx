import { taskPropertyControl } from './task-property-styles'
import { useState, useRef, useEffect, useCallback, type KeyboardEvent } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { TaskInfo, UserInfo } from '../types'
import { assigneeSearchName } from './task-assignee-name'

const optionClass =
  'px-3 py-1.5 text-xs hover:bg-warm cursor-pointer transition-colors flex items-center gap-2'

const avatarClass = 'h-[18px] w-[18px] rounded-full text-[8px]'

export function AssigneeText({
  task,
  users,
  onChange,
  property = false,
  disabled = false,
}: {
  task: TaskInfo
  users: UserInfo[]
  property?: boolean
  disabled?: boolean
  onChange: (v: string) => void
}) {
  const createPortal = useModalPortal(() => {
    close()
  })
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const optionRefs = useRef<Array<HTMLDivElement | null>>([])
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  const close = useCallback(() => {
    setOpen(false)
    setSearch('')
    setActiveIndex(0)
  }, [])

  useEffect(() => {
    function onDown(e: MouseEvent) {
      const t = e.target as Node
      if (!wrapperRef.current?.contains(t) && !dropdownRef.current?.contains(t)) close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [close])

  useEffect(() => {
    if (!open) {
      setPos(null)
      return
    }
    const rect = wrapperRef.current?.getBoundingClientRect()
    if (rect) setPos({ top: rect.bottom + 4, left: rect.left })
  }, [open])

  const assignee = task.assignedTo
  const name = assignee ? assigneeSearchName(assignee) : 'Unassigned'

  const filtered = search.trim()
    ? users.filter(
        (u) =>
          u.status === 'ACTIVE' &&
          assigneeSearchName(u).toLowerCase().includes(search.toLowerCase()),
      )
    : users.filter((u) => u.status === 'ACTIVE')

  useEffect(() => {
    if (!open) return
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  const select = (id: string) => {
    onChange(id)
    close()
  }

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => Math.min(index + 1, filtered.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const user = filtered[activeIndex]
      if (user) select(user.id)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    }
  }

  const portalTarget =
    (wrapperRef.current?.closest('[role="dialog"]') as HTMLElement | null) ?? document.body

  return (
    <div ref={wrapperRef} className={`relative inline-flex ${property ? 'min-w-0 flex-1' : ''}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={
          property
            ? `${taskPropertyControl} flex items-center gap-1.5 text-left text-ink`
            : 'inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer hover:opacity-70 transition-opacity bg-transparent border-none disabled:cursor-default'
        }
      >
        {assignee ? (
          <UserAvatar
            name={name}
            src={assignee.avatarUrl ?? null}
            size="xs"
            className={avatarClass}
          />
        ) : (
          <span
            className={`flex shrink-0 items-center justify-center rounded-full bg-accent text-white text-[8px] font-semibold ${avatarClass}`}
          >
            ?
          </span>
        )}
        <span className="truncate">{name}</span>
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{ position: 'fixed', top: pos.top, left: pos.left, minWidth: 200 }}
            className="z-[9999] bg-white border border-border rounded-lg shadow-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-2 border-b border-border">
              <input
                autoFocus
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setActiveIndex(0)
                }}
                onKeyDown={onSearchKeyDown}
                placeholder="Search members..."
                aria-label="Search members"
                aria-controls="assignee-options"
                aria-activedescendant={
                  filtered[activeIndex] ? `assignee-option-${filtered[activeIndex].id}` : undefined
                }
                className="w-full px-2.5 py-1.5 text-xs border border-border rounded-md outline-none focus:ring-1 focus:ring-ink/20"
              />
            </div>
            <div id="assignee-options" role="listbox" className="max-h-[240px] overflow-y-auto">
              {filtered.map((u, index) => (
                <div
                  key={u.id}
                  id={`assignee-option-${u.id}`}
                  ref={(el) => {
                    optionRefs.current[index] = el
                  }}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={`${optionClass} ${index === activeIndex ? 'bg-warm' : ''} ${u.id === task.assignedToId ? 'font-medium' : ''}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => select(u.id)}
                >
                  <UserAvatar
                    name={assigneeSearchName(u)}
                    src={u.avatarUrl ?? null}
                    size="xs"
                    className={avatarClass}
                  />
                  {assigneeSearchName(u)}
                </div>
              ))}
              {filtered.length === 0 && (
                <div className="px-3 py-3 text-xs text-muted text-center">No results</div>
              )}
            </div>
          </div>,
          portalTarget,
        )}
    </div>
  )
}
