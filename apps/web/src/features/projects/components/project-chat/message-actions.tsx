import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import type { ChatUser } from '@/shared/lib/chat-store'
import { ReadBySubmenu } from './read-by-submenu'
import { QUICK_REACTIONS } from './quick-reactions'
import {
  EMOJI_PICKER_HEIGHT,
  EMOJI_PICKER_WIDTH,
  EmojiMartPicker,
} from '@/shared/components/emoji-mart-picker'

interface MessageActionsProps {
  messageId: string
  isPinned?: boolean
  isOwn: boolean
  canDelete: boolean
  position: { x: number; y: number }
  isDm?: boolean
  senderId?: string | null
  members?: Array<{ user: ChatUser; isOnline: boolean }>
  readReceipts?: Array<{ userId: string; user: ChatUser }>
  onCopyMessage?: () => void
  onCopyImage?: () => void
  onReply: (id: string) => void
  onQuote: (id: string) => void
  onToggleReaction: (id: string, emoji: string) => void
  onPin?: (id: string, pin: boolean) => void
  onEdit: () => void
  onDelete: (id: string) => void
  onForward?: () => void
  onConvertToTask?: () => void
  onSetReminder?: () => void
  onVerifyGhazi?: () => void
  onClose: () => void
}

type MenuGroup = 'respond' | 'copy' | 'work' | 'manage'

const GROUP_ORDER: MenuGroup[] = ['respond', 'copy', 'work', 'manage']

export function MessageActions({
  messageId,
  isPinned,
  isOwn,
  canDelete,
  position,
  isDm,
  senderId,
  members,
  readReceipts,
  onCopyMessage,
  onCopyImage,
  onReply,
  onQuote,
  onToggleReaction,
  onPin,
  onEdit,
  onDelete,
  onForward,
  onConvertToTask,
  onSetReminder,
  onVerifyGhazi,
  onClose,
}: MessageActionsProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(menuRef, position)
  const [showReadBy, setShowReadBy] = useState(false)
  const [emojiFlyout, setEmojiFlyout] = useState<{ top: number; side: 'left' | 'right' } | null>(
    null,
  )

  const toggleEmojiFlyout = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const menu = menuRef.current?.getBoundingClientRect()
    if (emojiFlyout || !menu) return setEmojiFlyout(null)
    const row = event.currentTarget.getBoundingClientRect()
    const fitsRight = window.innerWidth - menu.right >= EMOJI_PICKER_WIDTH + 12
    const maxTop = window.innerHeight - 8 - EMOJI_PICKER_HEIGHT - menu.top
    setEmojiFlyout({
      side: fitsRight ? 'right' : 'left',
      top: Math.max(8 - menu.top, Math.min(row.top - menu.top, maxTop)),
    })
  }

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose()
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [onClose])

  const { recipients, seen, unseen } = useMemo(() => {
    const validReceipts = (readReceipts || []).filter((r) => r && r.user)
    const all = (members || []).map((m) => m.user).filter((u) => u && u.id !== senderId)
    const seenIds = new Set(validReceipts.map((r) => r.userId))
    return {
      recipients: all,
      seen: validReceipts.map((r) => r.user),
      unseen: all.filter((u) => !seenIds.has(u.id)),
    }
  }, [members, readReceipts, senderId])

  const showReadByItem = !isDm && isOwn && recipients.length >= 1

  const items: Array<{
    label: string
    icon: string
    group: MenuGroup
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void
    danger?: boolean
    active?: boolean
  }> = []

  if (onCopyMessage) {
    items.push({
      label: 'Copy message',
      group: 'copy',
      icon: 'M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z',
      onClick: () => {
        onCopyMessage()
        onClose()
      },
    })
  }

  if (onCopyImage) {
    items.push({
      label: 'Copy image',
      group: 'copy',
      icon: 'M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z',
      onClick: () => {
        onCopyImage()
        onClose()
      },
    })
  }

  items.push({
    label: 'Reply in thread',
    group: 'respond',
    icon: 'M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6',
    onClick: () => {
      onReply(messageId)
      onClose()
    },
  })

  items.push({
    label: 'Quote in reply',
    group: 'respond',
    icon: 'M9 7H6a3 3 0 00-3 3v1a3 3 0 003 3h1v1a3 3 0 01-3 3M20 7h-3a3 3 0 00-3 3v1a3 3 0 003 3h1v1a3 3 0 01-3 3',
    onClick: () => {
      onQuote(messageId)
      onClose()
    },
  })

  items.push({
    label: 'Add reaction',
    group: 'respond',
    icon: 'M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
    onClick: toggleEmojiFlyout,
    active: !!emojiFlyout,
  })

  if (onForward) {
    items.push({
      label: 'Forward',
      group: 'respond',
      icon: 'M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6',
      onClick: () => {
        onForward()
        onClose()
      },
    })
  }

  if (onConvertToTask) {
    items.push({
      label: 'Convert to task',
      group: 'work',
      icon: 'M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11',
      onClick: () => {
        onConvertToTask()
        onClose()
      },
    })
  }

  if (onSetReminder) {
    items.push({
      label: 'Set reminder',
      group: 'work',
      icon: 'M18 8A6 6 0 006 8c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
      onClick: () => {
        onSetReminder()
        onClose()
      },
    })
  }

  if (onVerifyGhazi) {
    items.push({
      label: 'Verify with Ghazi',
      group: 'work',
      icon: 'M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z',
      onClick: () => {
        onVerifyGhazi()
        onClose()
      },
    })
  }

  if (onPin) {
    items.push({
      label: isPinned ? 'Unpin message' : 'Pin message',
      group: 'work',
      icon: 'M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z',
      onClick: () => {
        onPin(messageId, !isPinned)
        onClose()
      },
    })
  }

  if (isOwn) {
    items.push({
      label: 'Edit message',
      group: 'manage',
      icon: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z',
      onClick: () => {
        onEdit()
        onClose()
      },
    })
  }

  if (canDelete) {
    items.push({
      label: 'Delete message',
      group: 'manage',
      icon: 'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16',
      onClick: () => {
        onDelete(messageId)
        onClose()
      },
      danger: true,
    })
  }

  function renderGroup(group: MenuGroup) {
    const groupItems = items.filter((item) => item.group === group)
    if (groupItems.length === 0) return null
    return (
      <div key={group} className="border-t border-border mt-0.5 pt-0.5">
        {groupItems.map((item) => (
          <button
            key={item.label}
            onClick={item.onClick}
            className={`w-full flex cursor-pointer items-center gap-2 px-3 py-1 text-[13px] leading-5 transition-colors ${
              item.danger
                ? 'text-red-600 hover:bg-red-50'
                : `text-ink hover:bg-ink/[0.06] ${item.active ? 'bg-ink/[0.06]' : ''}`
            }`}
          >
            <svg
              className="w-3.5 h-3.5 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={item.icon} />
            </svg>
            {item.label}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div
      ref={menuRef}
      className="fixed z-50 min-w-[180px] bg-white border border-border rounded-lg shadow-lg py-1"
      style={{ top: adjusted?.top ?? position.y, left: adjusted?.left ?? position.x }}
    >
      <div className="flex items-center gap-1 px-2 pb-1 pt-0.5">
        {QUICK_REACTIONS.map((reaction) => (
          <button
            key={reaction.emoji}
            type="button"
            title={reaction.label}
            onClick={() => {
              onToggleReaction(messageId, reaction.emoji)
              onClose()
            }}
            className="cursor-pointer rounded-md px-1.5 py-1 text-base leading-none hover:bg-ink/[0.06] transition-colors"
          >
            {reaction.emoji}
          </button>
        ))}
      </div>
      {GROUP_ORDER.filter((group) => group !== 'manage').map((group) => renderGroup(group))}
      {showReadByItem && (
        <div
          className="relative border-t border-border mt-0.5 pt-0.5"
          onMouseEnter={() => setShowReadBy(true)}
          onMouseLeave={() => setShowReadBy(false)}
        >
          <button className="w-full flex cursor-pointer items-center gap-2 px-3 py-1 text-[13px] leading-5 text-ink hover:bg-ink/[0.06] transition-colors">
            <svg
              className="w-3.5 h-3.5 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"
              />
              <circle cx="12" cy="12" r="3" strokeWidth={1.5} />
            </svg>
            <span className="flex-1 text-left">
              Read by {seen.length} of {recipients.length}
            </span>
            <svg
              className="w-3 h-3 text-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
          {showReadBy && <ReadBySubmenu seen={seen} unseen={unseen} />}
        </div>
      )}
      {renderGroup('manage')}
      {emojiFlyout && (
        <div
          className={`absolute overflow-hidden rounded-lg border border-border bg-white shadow-lg ${
            emojiFlyout.side === 'right' ? 'left-full ml-1' : 'right-full mr-1'
          }`}
          style={{ top: emojiFlyout.top }}
        >
          <EmojiMartPicker
            onSelect={(emoji) => {
              onToggleReaction(messageId, emoji)
              onClose()
            }}
          />
        </div>
      )}
    </div>
  )
}
