import {
  useState,
  useRef,
  useLayoutEffect,
  type MouseEvent,
  type TouchEvent,
  type ReactNode,
} from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useAssignableUsers } from '../hooks/use-bd-users'

interface Props {
  assignedTo:
    | { id: string; firstName: string; lastName: string; avatarUrl?: string | null }
    | null
    | undefined
  assignedToId: string | null
  onAssign: (userId: string | null) => void | Promise<void>
  variant?: 'sidebar' | 'inline'
}

function assigneeName(assignedTo: Props['assignedTo']) {
  return assignedTo ? `${assignedTo.firstName} ${assignedTo.lastName}` : 'Unassigned'
}

function stopEvent(event: MouseEvent<HTMLElement> | TouchEvent<HTMLElement>) {
  event.stopPropagation()
}

function AssigneePopover({
  triggerRef,
  open,
  onClose,
  children,
  minWidth,
}: {
  triggerRef: React.RefObject<HTMLElement | null>
  open: boolean
  onClose: () => void
  children: ReactNode
  minWidth: number
}) {
  const createPortal = useModalPortal(() => {
    onClose()
  })
  const [position, setPosition] = useState({ top: 0, left: 0 })

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPosition({
      top: Math.min(rect.bottom + 4, window.innerHeight - 280),
      left: Math.min(rect.left, window.innerWidth - minWidth - 8),
    })
  }, [minWidth, open, triggerRef])

  function closeFromBackdrop(event: MouseEvent<HTMLDivElement>) {
    event.stopPropagation()
    onClose()
  }

  if (!open) return null

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[60]"
        onClick={closeFromBackdrop}
        onMouseDown={stopEvent}
        onTouchStart={stopEvent}
      />
      <div
        className="fixed z-[61] max-h-60 overflow-y-auto rounded-lg border border-border bg-white py-1 shadow-lg"
        style={{ top: position.top, left: position.left, width: minWidth }}
        onClick={stopEvent}
        onMouseDown={stopEvent}
        onTouchStart={stopEvent}
      >
        {children}
      </div>
    </>,
    document.body,
  )
}

export function OpportunityAssignee({
  assignedTo,
  assignedToId,
  onAssign,
  variant = 'sidebar',
}: Props) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const { data: users } = useAssignableUsers()
  const inline = variant === 'inline'
  const minWidth = inline ? 200 : 220

  function toggleOpen(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation()
    setOpen((current) => !current)
  }

  function handleAssign(event: MouseEvent<HTMLButtonElement>, userId: string | null) {
    event.stopPropagation()
    setOpen(false)
    void onAssign(userId)
  }

  return (
    <div className={inline ? 'relative' : 'mb-4 relative'}>
      {!inline && <span className="text-xs text-muted">Assigned To</span>}
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleOpen}
        onMouseDown={stopEvent}
        onTouchStart={stopEvent}
        className={
          inline
            ? 'flex max-w-full items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-ink transition-colors hover:bg-warm'
            : 'mt-1 flex w-full items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-left text-xs font-medium text-ink transition-colors hover:bg-warm'
        }
      >
        {assignedTo ? (
          <UserAvatar
            name={assigneeName(assignedTo)}
            src={assignedTo.avatarUrl ?? null}
            size="xs"
          />
        ) : (
          <svg
            className={inline ? 'h-3.5 w-3.5 shrink-0 text-muted' : 'h-3.5 w-3.5 text-muted'}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M15 19a4 4 0 0 0-8 0" />
            <circle cx="11" cy="8" r="4" />
            <path d="M19 8v6M22 11h-6" />
          </svg>
        )}
        <span className="min-w-0 truncate">{assigneeName(assignedTo)}</span>
        <svg
          className="ml-auto h-3 w-3 shrink-0 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <AssigneePopover
        triggerRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        minWidth={minWidth}
      >
        <button
          type="button"
          className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors hover:bg-warm ${
            assignedToId === null ? 'font-semibold text-ink' : 'text-muted'
          }`}
          onMouseDown={stopEvent}
          onTouchStart={stopEvent}
          onClick={(event) => handleAssign(event, null)}
        >
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-warm text-[8px] text-muted">
            -
          </span>
          <span className="truncate">Unassigned</span>
        </button>
        {(users ?? []).map((user) => (
          <button
            key={user.id}
            type="button"
            className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors hover:bg-warm ${
              user.id === assignedToId ? 'font-semibold text-ink' : 'text-ink/80'
            }`}
            onMouseDown={stopEvent}
            onTouchStart={stopEvent}
            onClick={(event) => handleAssign(event, user.id)}
          >
            <UserAvatar
              name={`${user.firstName} ${user.lastName}`}
              src={user.avatarUrl}
              size="xs"
            />
            <span className="truncate">
              {user.firstName} {user.lastName}
            </span>
          </button>
        ))}
      </AssigneePopover>
    </div>
  )
}
