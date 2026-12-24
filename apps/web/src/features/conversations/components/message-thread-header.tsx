import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import { useAuthStore } from '@/shared/lib/auth'
import { useIsUserOnline } from '@/shared/lib/presence-store'
import { UserAvatar } from '@/shared/components/user-avatar'
import { ThreadHeaderMenu } from './thread-header-menu'
import type { ConversationInfo } from '../types'
import { PlatformBadge } from './conversation-card'

interface MessageThreadHeaderProps {
  conv: ConversationInfo
  missingFileCount: number
  readOnly?: boolean
  actions?: ReactNode
  onEdit?: () => void
  onScrollToFirstMissing?: () => void
  onBack?: () => void
}

export function MessageThreadHeader({
  conv,
  missingFileCount,
  onEdit,
  onScrollToFirstMissing,
  onBack,
  readOnly = false,
  actions,
}: MessageThreadHeaderProps) {
  const me = useAuthStore((s) => s.user)
  const isDirect = conv.type === 'DIRECT'
  const dmOther = isDirect ? (conv.members?.find((m) => m.userId !== me?.id) ?? null) : null
  const dmName = dmOther ? `${dmOther.user.firstName} ${dmOther.user.lastName}` : 'Direct message'
  const dmOnline = useIsUserOnline(dmOther?.user.id)

  return (
    <ThreadHeaderMenu conv={conv} enabled={!readOnly}>
      {(menuButton) => (
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-border bg-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button
                onClick={onBack}
                aria-label="Back"
                className="md:hidden -ml-1 p-1.5 rounded-md text-muted hover:text-ink hover:bg-warm transition-colors"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
            )}
            {isDirect ? (
              <UserAvatar
                name={dmName}
                src={dmOther?.user.avatarUrl ?? null}
                size="md"
                userId={dmOther?.user.id}
                isOnline={dmOnline}
              />
            ) : (
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-semibold shrink-0 ${getAvatarColor(conv.account?.name ?? conv.title ?? 'Unknown')}`}
              >
                {getInitials(conv.account?.name ?? conv.title ?? 'Unknown')}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-ink">
                  {isDirect
                    ? dmName
                    : ((readOnly ? conv.title : conv.account?.name) ?? conv.title ?? 'Unknown')}
                </p>
              </div>
              {isDirect ? (
                <p className="text-[11px] text-muted mt-0.5">{dmOnline ? 'Online' : 'Offline'}</p>
              ) : (
                <div className="flex items-center gap-2 mt-0.5">
                  <PlatformBadge platform={conv.platform ?? 'OTHER'} />
                  {conv.project && (
                    <Link
                      to={`/projects/${conv.project.id}`}
                      className="text-[11px] text-muted hover:text-ink transition-colors flex items-center gap-1"
                    >
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <rect x="3" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="14" width="7" height="7" rx="1" />
                        <rect x="3" y="14" width="7" height="7" rx="1" />
                      </svg>
                      {conv.project.name}
                    </Link>
                  )}
                  {conv.salesChannel && (
                    <a
                      href={conv.salesChannel.url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-muted hover:text-ink transition-colors flex items-center gap-1 no-underline"
                      title={conv.salesChannel.name}
                    >
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <path d="M3 9h18M9 21V9" />
                      </svg>
                      <span className="truncate max-w-[120px]">{conv.salesChannel.name}</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {actions}
            {!readOnly && (
              <>
                <button
                  data-manage="conversations"
                  onClick={onEdit}
                  className="flex items-center gap-1.5 text-xs text-muted hover:text-ink px-2.5 py-1.5 rounded-lg hover:bg-warm border border-border transition-colors"
                  title="Edit conversation"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    viewBox="0 0 24 24"
                  >
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
                  </svg>
                  Edit
                </button>
                {missingFileCount > 0 && (
                  <button
                    onClick={onScrollToFirstMissing}
                    className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 rounded-lg border border-amber-200 transition-colors"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      viewBox="0 0 24 24"
                    >
                      <path
                        d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    {missingFileCount} file{missingFileCount !== 1 ? 's' : ''} missing
                  </button>
                )}
              </>
            )}
            {readOnly && conv.teamsWebUrl && (
              <a
                href={conv.teamsWebUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-muted hover:text-ink underline"
              >
                Open in Teams
              </a>
            )}
            <span className="text-xs text-muted">
              {conv.messageCount} {conv.messageCount === 1 ? 'message' : 'messages'}
            </span>
            {!readOnly && menuButton}
          </div>
        </div>
      )}
    </ThreadHeaderMenu>
  )
}
