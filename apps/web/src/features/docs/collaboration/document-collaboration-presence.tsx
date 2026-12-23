import { useCallback, useRef, useState } from 'react'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import type {
  DocumentCollaborator,
  DocumentCollaborationStatus,
} from './document-collaboration-types'

const VISIBLE_WATCHERS = 3

export function DocumentCollaborationPresence({
  status,
  collaborators,
}: {
  status: DocumentCollaborationStatus
  collaborators: DocumentCollaborator[]
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close)

  if (status === 'disabled' || collaborators.length === 0) return null

  const overflow = collaborators.length - VISIBLE_WATCHERS

  return (
    <div
      ref={ref}
      className="relative flex items-center"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
    >
      <div className="flex items-center -space-x-1.5">
        {collaborators.slice(0, VISIBLE_WATCHERS).map((collaborator) => (
          <WatcherAvatar key={collaborator.clientId} collaborator={collaborator} />
        ))}
        {overflow > 0 ? (
          <button
            type="button"
            aria-label={`Show all ${collaborators.length} document watchers`}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="relative grid size-6 place-items-center rounded-full border-2 border-white bg-warm text-[9px] font-semibold text-muted transition-colors hover:bg-border hover:text-ink"
          >
            +{overflow}
          </button>
        ) : null}
      </div>
      {open ? (
        <div
          role="dialog"
          aria-label="Watching document now"
          className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-border bg-white p-2 shadow-xl"
        >
          <p className="px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
            Watching now
          </p>
          <div className="space-y-0.5">
            {collaborators.map((collaborator) => (
              <div
                key={collaborator.clientId}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5"
              >
                <Avatar collaborator={collaborator} className="size-7 text-[10px]" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-ink">{collaborator.name}</p>
                  <p className="truncate text-[10px] text-muted">
                    {collaborator.activeField === 'body' ? 'Editing document' : 'Viewing document'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function WatcherAvatar({ collaborator }: { collaborator: DocumentCollaborator }) {
  const activity = collaborator.activeField === 'body' ? 'editing' : 'viewing'
  return (
    <span
      data-document-watcher-avatar
      aria-label={`${collaborator.name} ${activity} document`}
      title={`${collaborator.name} ${activity} document`}
      className="relative rounded-full ring-2 ring-white"
    >
      <Avatar collaborator={collaborator} className="size-6 text-[9px]" />
    </span>
  )
}

function Avatar({
  collaborator,
  className,
}: {
  collaborator: DocumentCollaborator
  className: string
}) {
  return collaborator.avatarUrl ? (
    <img src={collaborator.avatarUrl} alt="" className={`${className} rounded-full object-cover`} />
  ) : (
    <span
      className={`grid place-items-center rounded-full font-semibold text-white ${className}`}
      style={{ backgroundColor: collaborator.color }}
    >
      {initials(collaborator.name)}
    </span>
  )
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}
