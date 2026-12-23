import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useAuthStore } from '@/shared/lib/auth'
import { useFindOrCreateDm } from '../api/dms'
import { useConversationScope, useDmPickerUsers, type DmPickerUser } from '../hooks'

type User = DmPickerUser

interface Props {
  open: boolean
  onClose: () => void
}

export function DmPickerPopover({ open, onClose }: Props) {
  const navigate = useNavigate()
  const me = useAuthStore((s) => s.user)
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const findOrCreate = useFindOrCreateDm()

  const { data: users = [] } = useDmPickerUsers(open)

  const internal = useConversationScope('internal', { enabled: open })

  const existingDmUserIds = useMemo(() => {
    const ids = new Set<string>()
    for (const c of internal.items) {
      if (c.type !== 'DIRECT') continue
      for (const m of c.members ?? []) {
        if (m.userId !== me?.id) ids.add(m.userId)
      }
    }
    return ids
  }, [internal.items, me?.id])

  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open, onClose])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return users
      .filter((u) => u.id !== me?.id)
      .filter((u) => !existingDmUserIds.has(u.id))
      .filter((u) => (q ? `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) : true))
      .slice(0, 12)
  }, [users, query, me?.id, existingDmUserIds])

  if (!open) return null

  function pick(u: User) {
    findOrCreate.mutate(u.id, {
      onSuccess: (dm) => {
        onClose()
        setQuery('')
        navigate(`/conversations/${dm.id}`)
      },
      onError: () => toast.error('Could not open DM'),
    })
  }

  return (
    <div
      ref={ref}
      className="absolute top-full right-0 md:right-auto md:left-0 mt-2 w-72 rounded-md border border-border bg-white shadow-lg z-40"
    >
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find a teammate"
        className="w-full px-3 py-2 border-b border-border text-sm outline-none bg-surface text-ink placeholder:text-muted"
      />
      <ul className="max-h-72 overflow-y-auto py-1">
        {filtered.map((u) => (
          <li key={u.id}>
            <button
              onClick={() => pick(u)}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-warm text-ink"
            >
              <UserAvatar
                name={`${u.firstName} ${u.lastName}`}
                src={u.avatarUrl}
                size="sm"
                userId={u.id}
              />
              <span className="truncate">
                {u.firstName} {u.lastName}
              </span>
            </button>
          </li>
        ))}
        {filtered.length === 0 && <li className="px-3 py-2 text-sm text-muted">No teammates</li>}
      </ul>
    </div>
  )
}
