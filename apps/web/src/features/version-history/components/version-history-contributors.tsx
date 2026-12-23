import { useEffect, useRef, useState } from 'react'
import type { VersionHistoryRevisionSummary, VersionHistoryUser } from '../types'
import { UserAvatar } from '@/shared/components/user-avatar'

interface VersionHistoryContributorsProps {
  revision: VersionHistoryRevisionSummary
}

export function VersionHistoryContributors({ revision }: VersionHistoryContributorsProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const contributors = uniqueUsers(revision.contributors)
  const primary = revision.primaryEditor ?? contributors[0] ?? null
  const others = contributors.filter((contributor) => contributor.id !== primary?.id)

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', closeOutside)
    return () => document.removeEventListener('mousedown', closeOutside)
  }, [open])

  if (!primary) return <span className="text-xs text-muted-foreground">System</span>

  return (
    <div
      ref={rootRef}
      className="relative flex min-w-0 items-center gap-2"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        event.stopPropagation()
        setOpen(false)
      }}
    >
      <UserAvatar name={userName(primary)} src={primary.avatarUrl} size="xs" />
      <span className="truncate text-xs text-muted-foreground">{userName(primary)}</span>
      {others.length > 0 && (
        <button
          type="button"
          className="shrink-0 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          aria-expanded={open}
          onClick={(event) => {
            event.stopPropagation()
            setOpen((value) => !value)
          }}
        >
          and {others.length} {others.length === 1 ? 'other' : 'others'}
        </button>
      )}
      {open && (
        <div
          role="dialog"
          aria-label="Version contributors"
          className="absolute left-0 top-full z-20 mt-2 min-w-56 rounded-lg border bg-popover p-2 text-popover-foreground shadow-lg"
          onClick={(event) => event.stopPropagation()}
        >
          <p className="px-2 pb-1.5 text-xs font-medium text-muted-foreground">Contributors</p>
          {contributors.map((contributor) => (
            <div key={contributor.id} className="flex items-center gap-2 rounded-md px-2 py-1.5">
              <UserAvatar name={userName(contributor)} src={contributor.avatarUrl} size="sm" />
              <span className="text-sm">{userName(contributor)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function uniqueUsers(users: VersionHistoryUser[]) {
  return [...new Map(users.map((user) => [user.id, user])).values()]
}

function userName(user: VersionHistoryUser) {
  return `${user.firstName} ${user.lastName}`.trim()
}
