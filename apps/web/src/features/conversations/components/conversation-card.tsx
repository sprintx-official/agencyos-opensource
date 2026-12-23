import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import { platformStyle } from '@/shared/lib/constants'
import { useAuthStore } from '@/shared/lib/auth'
import { chatDraftKey } from '@/shared/lib/chat-draft-key'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useIsUserOnline } from '@/shared/lib/presence-store'
import type { ConversationInfo } from '../types'
import { useHuddleStore } from '@/features/calls/store/huddle-store'
import { PhotoTile } from '@/features/projects/components/photo-tile'

function hasDraft(conv: ConversationInfo): boolean {
  if (typeof window === 'undefined') return false
  const candidates: string[] = []
  if (conv.type === 'PROJECT_CHAT' && conv.projectId) {
    candidates.push(chatDraftKey(conv.projectId))
  }
  if (conv.type === 'CHANNEL') {
    candidates.push(chatDraftKey(conv.id))
  }
  for (const k of candidates) {
    const raw = window.localStorage.getItem(k)
    if (raw && raw.length > 2) return true // empty drafts serialize as "{}"
  }
  return false
}

export function PlatformBadge({ platform }: { platform: string }) {
  const ps = platformStyle[platform] ?? { bg: 'bg-gray-50', text: 'text-gray-600', label: platform }
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${ps.bg} ${ps.text}`}>
      {ps.label}
    </span>
  )
}

interface ConversationCardProps {
  conv: ConversationInfo
  selected: boolean
  onClick: () => void
  onContextMenu?: (position: { x: number; y: number }) => void
}

export function ConversationCard({
  conv,
  selected,
  onClick,
  onContextMenu,
}: ConversationCardProps) {
  const me = useAuthStore((s) => s.user)
  const isLive = useHuddleStore((s) => !!s.liveByConversation[conv.id])
  const isDirect = conv.type === 'DIRECT'
  const dmOther = isDirect ? (conv.members?.find((m) => m.userId !== me?.id) ?? null) : null
  const dmName = dmOther ? `${dmOther.user.firstName} ${dmOther.user.lastName}` : 'Direct message'
  const dmOnline = useIsUserOnline(dmOther?.user.id)

  const groupName =
    conv.type === 'CHANNEL'
      ? (conv.title ?? 'Untitled channel')
      : (conv.project?.name ?? 'Untitled project')
  const title = isDirect ? dmName : groupName
  const avatarSource = groupName
  const groupPhoto = conv.type === 'CHANNEL' ? conv.avatarUrl : conv.project?.avatarUrl

  const initials = getInitials(avatarSource)
  const color = getAvatarColor(avatarSource)
  const hasUnread = !!conv.unreadCount && conv.unreadCount > 0

  return (
    <button
      onClick={onClick}
      onContextMenu={(e) => {
        if (!onContextMenu) return
        e.preventDefault()
        onContextMenu({ x: e.clientX, y: e.clientY })
      }}
      className={`w-full text-left px-3 py-1 border-l-2 transition-colors relative ${
        selected ? 'bg-warm border-l-ink' : 'hover:bg-warm/50 border-l-transparent'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {isDirect ? (
          <UserAvatar
            name={dmName}
            src={dmOther?.user.avatarUrl ?? null}
            size="sm"
            userId={dmOther?.user.id}
            isOnline={dmOnline}
          />
        ) : (
          <PhotoTile
            src={groupPhoto}
            alt={groupName}
            className={`w-6 h-6 rounded flex items-center justify-center text-[10px] font-semibold shrink-0 ${color}`}
          >
            {initials}
          </PhotoTile>
        )}

        {hasDraft(conv) && (
          <span
            className="shrink-0 text-[9px] font-semibold tracking-wide text-amber-600 uppercase"
            title="Unsent draft"
          >
            Draft
          </span>
        )}
        <p
          className={`flex-1 min-w-0 truncate text-[13px] leading-6 ${hasUnread ? 'font-semibold text-ink' : 'font-normal text-muted'}`}
        >
          {title}
        </p>

        {isLive && (
          <span className="relative flex shrink-0 h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
          </span>
        )}
        {hasUnread && (
          <span className="shrink-0 text-[10px] bg-red-500 text-white rounded-full px-1.5 min-w-[18px] text-center font-medium leading-4">
            {conv.unreadCount! > 9 ? '9+' : conv.unreadCount}
          </span>
        )}
      </div>
    </button>
  )
}
