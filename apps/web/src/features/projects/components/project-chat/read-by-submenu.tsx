import { useLayoutEffect, useRef, useState } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { ChatUser } from '@/shared/lib/chat-store'

interface ReadBySubmenuProps {
  seen: ChatUser[]
  unseen: ChatUser[]
}

export function ReadBySubmenu({ seen, unseen }: ReadBySubmenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [side, setSide] = useState<'right' | 'left'>('right')
  const [shiftY, setShiftY] = useState(0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const padding = 8
    const rect = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight

    const parentRect = el.parentElement?.getBoundingClientRect()
    const spaceRight = parentRect ? vw - parentRect.right : vw - rect.left
    const spaceLeft = parentRect ? parentRect.left : rect.right
    const overflowsRight = rect.right > vw - padding
    let nextSide: 'right' | 'left' = 'right'
    if (overflowsRight) {
      nextSide = spaceLeft >= spaceRight ? 'left' : 'right'
    }
    setSide(nextSide)

    let nextShift = 0
    if (rect.bottom > vh - padding) {
      nextShift = vh - padding - rect.bottom
    }
    if (rect.top + nextShift < padding) {
      nextShift = padding - rect.top
    }
    setShiftY(nextShift)
  }, [seen.length, unseen.length])

  const sideClass = side === 'right' ? 'left-full ml-0.5' : 'right-full mr-0.5'

  return (
    <div
      ref={ref}
      className={`absolute top-0 ${sideClass} bg-white border border-border rounded-lg shadow-lg py-1 min-w-[220px] max-h-[60vh] overflow-y-auto`}
      style={shiftY ? { transform: `translateY(${shiftY}px)` } : undefined}
    >
      <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider">
        Seen ({seen.length})
      </p>
      {seen.length === 0 ? (
        <div className="px-3 py-1.5 text-[11px] text-muted/70 italic">No one yet</div>
      ) : (
        seen.map((u) => <UserRow key={u.id} user={u} />)
      )}

      {unseen.length > 0 && (
        <>
          <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider mt-1">
            Not seen yet ({unseen.length})
          </p>
          {unseen.map((u) => (
            <UserRow key={u.id} user={u} muted />
          ))}
        </>
      )}
    </div>
  )
}

function UserRow({ user, muted }: { user: ChatUser; muted?: boolean }) {
  const fullName = `${user.firstName} ${user.lastName}`.trim()
  return (
    <div
      className={`flex items-center gap-2 px-3 py-1.5 text-[12px] ${muted ? 'text-muted/80' : 'text-ink'}`}
    >
      <UserAvatar name={fullName} src={user.avatarUrl} size="sm" />
      <span className="truncate">{fullName}</span>
    </div>
  )
}
