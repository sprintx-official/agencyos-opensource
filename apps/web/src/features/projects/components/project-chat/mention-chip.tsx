import { useNavigate } from 'react-router'
import { UserAvatar } from '@/shared/components/user-avatar'
import { UserHoverCard } from '@/shared/components/user-hover-card'
import { useIsUserOnline } from '@/shared/lib/presence-store'
import { useAuthStore } from '@/shared/lib/auth'
import type { ChatUser } from '@/shared/lib/chat-store'
import { chatUserName } from './chat-user-name'

interface MentionChipProps {
  user: ChatUser
}

export function MentionChip({ user }: MentionChipProps) {
  const isOnline = useIsUserOnline(user.id)
  const navigate = useNavigate()
  const me = useAuthStore((s) => s.user)
  const fullName = chatUserName(user)
  const isSelf = me?.id === user.id

  function openDm(e: React.MouseEvent | React.KeyboardEvent) {
    if (isSelf) return
    e.stopPropagation()
    navigate(`/conversations/dm/${user.id}`)
  }

  return (
    <UserHoverCard userId={user.id}>
      <span
        role={isSelf ? undefined : 'button'}
        tabIndex={isSelf ? -1 : 0}
        onClick={isSelf ? undefined : openDm}
        onKeyDown={
          isSelf
            ? undefined
            : (e) => {
                if (e.key === 'Enter' || e.key === ' ') openDm(e)
              }
        }
        className={`inline-flex items-center gap-1 pl-0.5 pr-1.5 py-px rounded-md bg-blue-50 text-blue-700 font-medium ${
          isSelf ? '' : 'cursor-pointer hover:bg-blue-100'
        } transition-colors select-none align-middle`}
      >
        <UserAvatar name={fullName} src={user.avatarUrl} size="xs" isOnline={isOnline} />
        <span className="leading-none">@{fullName}</span>
      </span>
    </UserHoverCard>
  )
}
