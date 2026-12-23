import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { toast } from 'sonner'
import type { User } from '@agencyos/types'
import { useAllUsers } from '@/shared/hooks/use-all-users'
import { roleLabel } from '@/shared/lib/constants'
import { useIsUserOnline } from '@/shared/lib/presence-store'
import { useChatAttendanceStatus } from '@/features/attendance/api'
import { ChatAttendanceStatusBadge } from '@/features/attendance/components/chat-attendance-status'
import { useAuthStore } from '@/shared/lib/auth'
import { useHuddleStore } from '@/features/calls/store/huddle-store'
import { UserAvatar } from './user-avatar'

interface UserHoverCardProps {
  userId: string
  children: React.ReactNode
  openDelayMs?: number
  closeDelayMs?: number
}

export function UserHoverCard({
  userId,
  children,
  openDelayMs = 300,
  closeDelayMs = 150,
}: UserHoverCardProps) {
  const createPortal = useModalPortal(() => {
    setOpen(false)
  })
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const containerRef = useRef<HTMLSpanElement | null>(null)

  const { data: users } = useAllUsers<User>({ enabled: open, staleTime: 5 * 60 * 1000 })

  const user = useMemo(() => users?.find((u) => u.id === userId), [users, userId])
  const isOnline = useIsUserOnline(userId)
  const currentUserId = useAuthStore((state) => state.user?.id)
  const activeHuddle = useHuddleStore((state) => state.active)
  const huddleWindow = useHuddleStore((state) => state.huddleWindow)
  const isInHuddle = userId === currentUserId && (activeHuddle !== null || huddleWindow !== null)
  const { data: attendanceStatus } = useChatAttendanceStatus(userId, open)

  const openPopover = useCallback(() => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    hoverTimerRef.current = setTimeout(() => {
      const rect = containerRef.current?.getBoundingClientRect()
      if (rect) setPosition({ top: rect.bottom + 4, left: rect.left })
      setOpen(true)
    }, openDelayMs)
  }, [openDelayMs])

  const scheduleClose = useCallback(() => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    hoverTimerRef.current = setTimeout(() => setOpen(false), closeDelayMs)
  }, [closeDelayMs])

  const cancelClose = useCallback(() => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
  }, [])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(
    () => () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    },
    [],
  )

  const handleCopyEmail = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (!user?.email) return
      try {
        await navigator.clipboard.writeText(user.email)
        toast.success('Email copied')
      } catch {
        toast.error('Could not copy email')
      }
    },
    [user?.email],
  )

  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : ''
  const role = user?.role ? roleLabel[user.role] : null

  return (
    <span
      ref={containerRef}
      className="inline-block shrink-0 self-start align-middle"
      onMouseEnter={openPopover}
      onMouseLeave={scheduleClose}
      onFocus={() => setOpen(true)}
      onBlur={scheduleClose}
    >
      {children}

      {open &&
        user &&
        position &&
        createPortal(
          <div
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            style={{ position: 'fixed', top: position.top, left: position.left }}
            className="z-[9999] w-64 rounded-xl border border-border bg-white shadow-lg p-3 flex flex-col gap-2"
          >
            <div className="flex items-center gap-3">
              <div className="shrink-0">
                <UserAvatar
                  name={fullName}
                  src={user.avatarUrl}
                  size="lg"
                  isOnline={isOnline}
                  isInHuddle={isInHuddle}
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[14px] font-semibold text-ink truncate">{fullName}</span>
                {role && <span className="text-[11px] text-muted">{role}</span>}
                <span
                  className={`text-[10px] ${isInHuddle ? 'text-red-600' : isOnline ? 'text-green-600' : 'text-muted'}`}
                >
                  {isInHuddle ? 'In huddle' : isOnline ? 'Online' : 'Offline'}
                </span>
                {attendanceStatus && (
                  <div className="mt-1">
                    <ChatAttendanceStatusBadge status={attendanceStatus} />
                  </div>
                )}
              </div>
            </div>
            {user.email && (
              <div className="flex items-center gap-1.5 border-t border-border pt-2">
                <a
                  href={`mailto:${user.email}`}
                  className="text-[11px] text-blue-600 hover:underline truncate flex-1 min-w-0"
                >
                  {user.email}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="shrink-0 p-1 text-muted hover:text-ink hover:bg-warm rounded transition-colors"
                  title="Copy email"
                  aria-label="Copy email"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    viewBox="0 0 24 24"
                  >
                    <rect x="9" y="9" width="13" height="13" rx="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </span>
  )
}
