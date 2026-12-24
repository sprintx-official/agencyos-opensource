import { useEffect, useRef, useState } from 'react'
import { EMOJI_MAP } from './emoji-picker'
import { ReactionTooltip } from '@/shared/components/reaction-tooltip'
import type { ChatReaction } from '@/shared/lib/chat-store'
import type { ChatMessageReactionGroup } from './chat-message-render-model'

const HOVER_DELAY_MS = 200
const LONG_PRESS_DELAY_MS = 500
const TOUCH_AUTO_DISMISS_MS = 3000

interface ReactionChipProps {
  emoji: string
  reactions: ChatReaction[]
  hasOwn: boolean
  popped: boolean
  currentUserId: string | undefined
  onClick: () => void
}

function ReactionChip({
  emoji,
  reactions,
  hasOwn,
  popped,
  currentUserId,
  onClick,
}: ReactionChipProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [tooltipOpen, setTooltipOpen] = useState(false)
  const hoverTimerRef = useRef<number | null>(null)
  const longPressTimerRef = useRef<number | null>(null)
  // a long-press opens the tooltip; suppress the touchend click so it doesn't also toggle
  const longPressedRef = useRef(false)

  const clearTimers = () => {
    if (hoverTimerRef.current != null) {
      window.clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    if (longPressTimerRef.current != null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const handleEnter = () => {
    hoverTimerRef.current = window.setTimeout(() => setTooltipOpen(true), HOVER_DELAY_MS)
  }
  const handleLeave = () => {
    clearTimers()
    setTooltipOpen(false)
  }

  const handleTouchStart = () => {
    longPressedRef.current = false
    longPressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true
      setTooltipOpen(true)
    }, LONG_PRESS_DELAY_MS)
  }
  const handleTouchEnd = () => {
    if (longPressTimerRef.current != null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const handleClick = (e: React.MouseEvent) => {
    if (longPressedRef.current) {
      e.preventDefault()
      longPressedRef.current = false
      return
    }
    onClick()
  }

  // touch-opened tooltips dismiss on outside tap or 3s timeout
  useEffect(() => {
    if (!tooltipOpen) return
    const handleOutside = (e: TouchEvent) => {
      if (!buttonRef.current?.contains(e.target as Node)) setTooltipOpen(false)
    }
    document.addEventListener('touchstart', handleOutside)
    const id = window.setTimeout(() => setTooltipOpen(false), TOUCH_AUTO_DISMISS_MS)
    return () => {
      document.removeEventListener('touchstart', handleOutside)
      window.clearTimeout(id)
    }
  }, [tooltipOpen])

  const reactors = reactions.map((r) => ({
    userId: r.userId,
    name: `${r.user.firstName} ${r.user.lastName}`,
  }))
  const glyph = EMOJI_MAP[emoji] || emoji

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleClick}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        onFocus={handleEnter}
        onBlur={handleLeave}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onTouchMove={handleTouchEnd}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] border transition-all ${popped ? 'reacted' : ''} ${hasOwn ? 'bg-blue-50 border-blue-200 text-blue-700 shadow-sm ring-1 ring-blue-200' : 'bg-surface border-border text-muted hover:border-gray-300 hover:bg-warm'}`}
        aria-label={`${reactions.length} reacted with ${glyph}`}
      >
        {glyph} <span className="tabular-nums">{reactions.length}</span>
      </button>
      {tooltipOpen && (
        <ReactionTooltip
          anchorEl={buttonRef.current}
          reactors={reactors}
          emoji={glyph}
          currentUserId={currentUserId}
        />
      )}
    </>
  )
}

interface MessageReactionsProps {
  reactionGroups: Record<string, ChatMessageReactionGroup>
  poppedKey: string | null
  userId: string | undefined
  messageId: string
  onToggleReaction: (messageId: string, emoji: string) => void
  onSetPoppedKey: (key: string | null) => void
  onOpenEmojiPicker: (anchor: HTMLElement) => void
}

export function MessageReactions({
  reactionGroups,
  poppedKey,
  userId,
  messageId,
  onToggleReaction,
  onSetPoppedKey,
  onOpenEmojiPicker,
}: MessageReactionsProps) {
  if (Object.keys(reactionGroups).length === 0) return null

  return (
    <div className="flex flex-wrap gap-1 mt-1.5 items-center">
      {Object.entries(reactionGroups).map(([emoji, group]) => {
        return (
          <ReactionChip
            key={emoji}
            emoji={emoji}
            reactions={group.reactions}
            hasOwn={group.hasOwn}
            popped={poppedKey === emoji}
            currentUserId={userId}
            onClick={() => {
              onToggleReaction(messageId, emoji)
              onSetPoppedKey(emoji)
              setTimeout(() => onSetPoppedKey(null), 260)
            }}
          />
        )
      })}
      <button
        data-manage="conversations"
        type="button"
        onClick={(e) => onOpenEmojiPicker(e.currentTarget)}
        className="inline-flex items-center justify-center w-5 h-5 rounded-full text-muted hover:text-ink transition-colors text-[11px]"
        title="Add reaction"
      >
        +
      </button>
    </div>
  )
}
