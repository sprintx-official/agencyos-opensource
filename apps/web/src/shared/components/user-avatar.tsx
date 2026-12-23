import { useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { useHuddleStore } from '@/features/calls/store/huddle-store'
import { cn, getAvatarColor, getInitials } from '@/shared/lib/utils'
import { UserHoverCard } from './user-hover-card'

type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const SIZE_CLASSES: Record<Size, string> = {
  xs: 'w-4 h-4 text-[6px]',
  sm: 'w-6 h-6 text-[9px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-10 h-10 text-sm',
  xl: 'w-14 h-14 text-lg',
}

const DOT_SIZE_CLASSES: Record<Size, string> = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-1.5 h-1.5',
  md: 'w-2 h-2',
  lg: 'w-2 h-2',
  xl: 'w-2.5 h-2.5',
}

export interface UserAvatarProps {
  name: string
  src?: string | null
  size?: Size
  className?: string
  title?: string
  /** When true, renders a green online dot overlay. Otherwise no dot. */
  isOnline?: boolean
  /** When true, renders a red huddle dot overlay. */
  isInHuddle?: boolean
  /** When set, wraps the avatar in a hover card showing the user's profile. */
  userId?: string
}

export function UserAvatar({
  name,
  src,
  size = 'md',
  className,
  title,
  isOnline,
  isInHuddle = false,
  userId,
}: UserAvatarProps) {
  const [failed, setFailed] = useState(false)
  const currentUserId = useAuthStore((state) => state.user?.id)
  const huddleActive = useHuddleStore(
    (state) => state.active !== null || state.huddleWindow !== null,
  )
  const showHuddle = isInHuddle || (userId != null && userId === currentUserId && huddleActive)
  const baseClasses = cn(
    'rounded-lg flex-shrink-0 flex items-center justify-center font-semibold select-none overflow-hidden',
    SIZE_CLASSES[size],
    className,
  )

  const avatar =
    src && !failed ? (
      <img
        src={src}
        alt={name}
        title={title}
        className={cn(baseClasses, 'object-cover')}
        onError={() => setFailed(true)}
      />
    ) : (
      // A span: avatars also sit inside paragraphs (chat mention chips).
      <span className={cn(baseClasses, getAvatarColor(name))} title={title}>
        {getInitials(name)}
      </span>
    )

  const wrapped =
    isOnline === undefined && !showHuddle ? (
      avatar
    ) : (
      <span className="relative inline-block shrink-0 self-start rounded-lg">
        {avatar}
        {(isOnline === true || showHuddle) && (
          <span
            className={cn(
              'absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-panel',
              showHuddle ? 'bg-red-500' : 'bg-green-500',
              DOT_SIZE_CLASSES[size],
            )}
            aria-label={showHuddle ? 'In huddle' : 'Online'}
          />
        )}
      </span>
    )

  if (userId) {
    return <UserHoverCard userId={userId}>{wrapped}</UserHoverCard>
  }

  return wrapped
}
