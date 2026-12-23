import { useRef, useState, useEffect } from 'react'
import { ConnectionIndicator } from './chat-connection-indicator'
import { ChatHeaderActionsMenu } from './chat-header-actions-menu'
import { ProjectDeadlineChips } from './project-deadline-chips'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { ConnectionStatus } from '@/features/projects/components/project-chat/use-conversation-socket'
import type { ChatUser } from '@/shared/lib/chat-store'
import { HuddleStartButton } from '@/features/calls'
import { useChatAttendanceStatus } from '@/features/attendance/api'
import { ChatAttendanceStatusBadge } from '@/features/attendance/components/chat-attendance-status'
import { useConversationSettings } from './conversation-settings-api'

export interface ChatHeaderMembersAction {
  canManage: boolean
  onOpen: () => void
}

export interface ChatHeaderSettingsAction {
  onOpen: () => void
}

interface ChatHeaderProps {
  connectionStatus: ConnectionStatus
  onlineCount: number
  showPinned: boolean
  chatActive: boolean
  pinnedCount: number
  showSearch: boolean
  searchEnabled?: boolean
  conversationId?: string
  projectId?: string
  projectName?: string
  channelTitle?: string
  dmTitle?: string
  dmOther?: ChatUser | null
  dmOtherOnline?: boolean
  canRename?: boolean
  triggerRename?: boolean
  onRename?: (name: string) => void
  onTogglePinned: () => void
  onToggleSearch: () => void
  onBack?: () => void
  onOpenDeliverables?: () => void
  flush?: boolean
  membersAction?: ChatHeaderMembersAction
  settingsAction?: ChatHeaderSettingsAction
}

export function ChatHeader({
  connectionStatus,
  onlineCount,
  showPinned,
  chatActive,
  pinnedCount,
  showSearch,
  searchEnabled = true,
  conversationId,
  projectId,
  projectName,
  channelTitle,
  dmTitle,
  dmOther,
  dmOtherOnline,
  canRename,
  triggerRename,
  onRename,
  onTogglePinned,
  onToggleSearch,
  onBack,
  onOpenDeliverables,
  flush,
  membersAction,
  settingsAction,
}: ChatHeaderProps) {
  const isDm = !!dmOther
  const { data: attendanceStatus } = useChatAttendanceStatus(dmOther?.id)
  const { data: settings } = useConversationSettings(
    conversationId,
    !isDm && !!(channelTitle || projectName),
  )
  const groupPhoto = settings?.photo?.avatarUrl
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [showActionsMenu, setShowActionsMenu] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const actionsMenuTriggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (triggerRename && channelTitle) {
      setDraft(channelTitle)
      setEditing(true)
    }
  }, [triggerRename, channelTitle])

  useEffect(() => {
    if (editing) {
      inputRef.current?.select()
    }
  }, [editing])

  function commitRename() {
    const trimmed = draft.trim()
    if (trimmed && trimmed !== channelTitle) {
      onRename?.(trimmed)
    }
    setEditing(false)
  }

  function cancelRename() {
    setEditing(false)
  }

  function handleActionsMenuChange(open: boolean) {
    setShowActionsMenu(open)
  }

  const showOnlineCount = onlineCount > 0 && connectionStatus === 'connected'
  const showStatusText = isDm || showOnlineCount

  const displayTitle = dmTitle
    ? dmTitle
    : channelTitle
      ? `# ${channelTitle}`
      : projectName
        ? `# ${projectName}`
        : '# Chat'

  return (
    <div
      className={`flex items-center justify-between gap-2 px-5 bg-white ${
        flush ? 'pt-3 pb-1.5' : 'py-3 border-b border-border'
      }`}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {onBack && (
          <button
            onClick={onBack}
            aria-label="Back"
            className="md:hidden -ml-2 p-1.5 rounded-md text-muted hover:text-ink hover:bg-warm transition-colors"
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
        <div className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden">
          {!isDm && groupPhoto && (
            <img src={groupPhoto} alt="" className="h-6 w-6 shrink-0 rounded object-cover" />
          )}
          {isDm && dmOther && (
            <UserAvatar
              name={`${dmOther.firstName} ${dmOther.lastName}`}
              src={dmOther.avatarUrl ?? null}
              size="sm"
              userId={dmOther.id}
              isOnline={dmOtherOnline}
            />
          )}
          {editing ? (
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename()
                else if (e.key === 'Escape') cancelRename()
              }}
              onBlur={commitRename}
              className="text-sm font-semibold text-ink bg-warm border border-ink/20 rounded px-1.5 py-0.5 focus:outline-none focus:border-ink/40 min-w-0 w-40"
            />
          ) : (
            <span
              className={`text-sm font-semibold text-ink min-w-0 truncate whitespace-nowrap ${canRename ? 'cursor-text select-none' : ''}`}
              onDoubleClick={() => {
                if (canRename && channelTitle) {
                  setDraft(channelTitle)
                  setEditing(true)
                }
              }}
            >
              {displayTitle}
            </span>
          )}
          {isDm && (
            <div className="lg:hidden shrink-0">
              <ChatAttendanceStatusBadge status={attendanceStatus} />
            </div>
          )}
          {!isDm && <ConnectionIndicator status={connectionStatus} compact />}
          {projectId && onOpenDeliverables && (
            <ProjectDeadlineChips projectId={projectId} onOpenDeliverables={onOpenDeliverables} />
          )}
        </div>
        {showStatusText && <div className="hidden lg:block w-px h-4 bg-border" />}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {isDm ? (
            <>
              <span className="text-xs text-muted">{dmOtherOnline ? 'Online' : 'Offline'}</span>
              <ChatAttendanceStatusBadge status={attendanceStatus} />
            </>
          ) : (
            showOnlineCount && <span className="text-xs text-muted">{onlineCount} online</span>
          )}
        </div>
      </div>
      <div className="hidden lg:flex items-center gap-1 shrink-0 whitespace-nowrap">
        {conversationId && <HuddleStartButton conversationId={conversationId} />}
        {chatActive && (
          <button
            onClick={onTogglePinned}
            className={`p-1.5 rounded-md transition-colors relative ${
              showPinned ? 'bg-warm text-ink' : 'text-muted hover:text-ink hover:bg-warm'
            }`}
            title="Pinned messages"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
              />
            </svg>
            {pinnedCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-amber-500 text-white text-[8px] rounded-full flex items-center justify-center font-bold">
                {pinnedCount}
              </span>
            )}
          </button>
        )}
        {searchEnabled && chatActive && (
          <button
            onClick={onToggleSearch}
            className={`p-1.5 rounded-md transition-colors ${
              showSearch ? 'bg-warm text-ink' : 'text-muted hover:text-ink hover:bg-warm'
            }`}
            title="Search messages"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </button>
        )}
        {membersAction && (
          <button
            onClick={membersAction.onOpen}
            aria-haspopup="dialog"
            aria-label="View members"
            title="View members"
            className="p-1.5 rounded-md transition-colors text-muted hover:text-ink hover:bg-warm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-5.13a4 4 0 11-8 0 4 4 0 018 0zm6 0a4 4 0 11-8 0 4 4 0 018 0z"
              />
            </svg>
          </button>
        )}
        {settingsAction && (
          <button
            type="button"
            onClick={settingsAction.onOpen}
            aria-label="Channel settings"
            title="Channel settings"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-warm hover:text-ink"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="3" strokeWidth="1.5" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
                d="M19.4 15a1.7 1.7 0 00.34 1.87l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0015 19.36V21h-4v-1.64a1.7 1.7 0 00-1.91.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 006.6 15H5v-4h1.6a1.7 1.7 0 00-.34-1.87l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0011 6V4h4v2a1.7 1.7 0 001.91.3l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0019.4 11H21v4h-1.6z"
              />
            </svg>
          </button>
        )}
      </div>
      <ChatHeaderActionsMenu
        open={showActionsMenu}
        onOpenChange={handleActionsMenuChange}
        triggerRef={actionsMenuTriggerRef}
        conversationId={conversationId}
        searchEnabled={searchEnabled}
        showPinned={showPinned}
        chatActive={chatActive}
        showSearch={showSearch}
        membersAction={membersAction}
        settingsAction={settingsAction}
        onTogglePinned={onTogglePinned}
        onToggleSearch={onToggleSearch}
      />
    </div>
  )
}
