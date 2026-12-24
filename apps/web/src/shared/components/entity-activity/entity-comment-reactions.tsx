import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { SmilePlus } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { EmojiMartPicker } from '@/shared/components/emoji-mart-picker'
import { Popover } from '@/shared/components/popover'
import { ReactionTooltip } from '@/shared/components/reaction-tooltip'
import { setCommentReaction } from './entity-activity-api'
import type { EntityComment, EntityCommentReaction } from './entity-comment-types'

const HOVER_DELAY_MS = 200
const LONG_PRESS_DELAY_MS = 500
const TOUCH_AUTO_DISMISS_MS = 3000

interface ReactionChipProps {
  emoji: string
  reactions: EntityCommentReaction[]
  currentUserId: string
  selected: boolean
  disabled: boolean
  onToggle: () => void
}

function ReactionChip({
  emoji,
  reactions,
  currentUserId,
  selected,
  disabled,
  onToggle,
}: ReactionChipProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [tooltipOpen, setTooltipOpen] = useState(false)
  const hoverTimerRef = useRef<number | null>(null)
  const longPressTimerRef = useRef<number | null>(null)
  const longPressedRef = useRef(false)

  const clearTimers = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const openAfterHover = () => {
    hoverTimerRef.current = window.setTimeout(() => setTooltipOpen(true), HOVER_DELAY_MS)
  }

  const closeTooltip = () => {
    clearTimers()
    setTooltipOpen(false)
  }

  const startLongPress = () => {
    longPressedRef.current = false
    longPressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true
      setTooltipOpen(true)
    }, LONG_PRESS_DELAY_MS)
  }

  const endLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  useEffect(() => {
    if (!tooltipOpen) return
    const closeOnOutsideTouch = (event: TouchEvent) => {
      if (!buttonRef.current?.contains(event.target as Node)) setTooltipOpen(false)
    }
    document.addEventListener('touchstart', closeOnOutsideTouch)
    const timeout = window.setTimeout(() => setTooltipOpen(false), TOUCH_AUTO_DISMISS_MS)
    return () => {
      document.removeEventListener('touchstart', closeOnOutsideTouch)
      window.clearTimeout(timeout)
    }
  }, [tooltipOpen])

  const reactors = reactions.map((reaction) => ({
    userId: reaction.userId,
    name: `${reaction.user.firstName} ${reaction.user.lastName}`.trim(),
  }))
  const label = `${emoji}, ${reactions.length} ${reactions.length === 1 ? 'reaction' : 'reactions'}`

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-pressed={selected}
        disabled={disabled}
        onClick={(event) => {
          if (longPressedRef.current) {
            event.preventDefault()
            longPressedRef.current = false
            return
          }
          onToggle()
        }}
        onMouseEnter={openAfterHover}
        onMouseLeave={closeTooltip}
        onFocus={openAfterHover}
        onBlur={closeTooltip}
        onTouchStart={startLongPress}
        onTouchEnd={endLongPress}
        onTouchCancel={endLongPress}
        onTouchMove={endLongPress}
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition ${
          selected
            ? 'border-accent/25 bg-accent/10 text-accent'
            : 'border-border text-muted hover:border-accent/30 hover:text-ink'
        }`}
      >
        <span>{emoji}</span>
        <span>{reactions.length}</span>
      </button>
      {tooltipOpen ? (
        <ReactionTooltip
          anchorEl={buttonRef.current}
          reactors={reactors}
          emoji={emoji}
          currentUserId={currentUserId}
        />
      ) : null}
    </>
  )
}

interface EntityCommentReactionsProps {
  entityId: string
  basePath: string
  commentsCacheKey: string
  timelineCacheKey: string
  comment: EntityComment
  disabled?: boolean
}

export function EntityCommentReactions({
  entityId,
  basePath,
  commentsCacheKey,
  timelineCacheKey,
  comment,
  disabled = false,
}: EntityCommentReactionsProps) {
  const [reactions, setReactions] = useState(comment.reactions)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pendingEmoji, setPendingEmoji] = useState<string | null>(null)
  const pickerAnchorRef = useRef<HTMLButtonElement>(null)
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const reactionMutation = useMutation({
    mutationFn: ({ path, emoji, reacted }: { path: string; emoji: string; reacted: boolean }) =>
      setCommentReaction(path, emoji, reacted),
  })

  useEffect(() => setReactions(comment.reactions), [comment.reactions])

  const groups = useMemo(() => {
    const grouped = new Map<string, EntityCommentReaction[]>()
    for (const reaction of reactions) {
      const existing = grouped.get(reaction.emoji) ?? []
      existing.push(reaction)
      grouped.set(reaction.emoji, existing)
    }
    return [...grouped.entries()].map(([emoji, values]) => ({ emoji, reactions: values }))
  }, [reactions])

  const updateCommentCache = (next: EntityCommentReaction[]) => {
    queryClient.setQueryData<EntityComment[]>([commentsCacheKey, entityId], (comments) =>
      comments?.map((item) => (item.id === comment.id ? { ...item, reactions: next } : item)),
    )
  }

  const toggleReaction = async (emoji: string) => {
    if (!user || disabled || pendingEmoji) return
    const previous = reactions
    const reacted = previous.some(
      (reaction) => reaction.emoji === emoji && reaction.userId === user.id,
    )
    const next = reacted
      ? previous.filter((reaction) => !(reaction.emoji === emoji && reaction.userId === user.id))
      : [
          ...previous,
          {
            id: `optimistic-${comment.id}-${user.id}-${emoji}`,
            commentId: comment.id,
            userId: user.id,
            emoji,
            createdAt: new Date().toISOString(),
            user: {
              id: user.id,
              firstName: user.firstName,
              lastName: user.lastName,
              avatarUrl: user.avatarUrl,
            },
          },
        ]
    setPendingEmoji(emoji)
    setReactions(next)
    updateCommentCache(next)
    try {
      const path = `${basePath}/comments/${comment.id}/reactions`
      await reactionMutation.mutateAsync({ path, emoji, reacted })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [commentsCacheKey, entityId] }),
        queryClient.invalidateQueries({ queryKey: [timelineCacheKey, entityId] }),
      ])
    } catch {
      setReactions(previous)
      updateCommentCache(previous)
      toast.error('Failed to update reaction')
    } finally {
      setPendingEmoji(null)
    }
  }

  if (!user) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {groups.map((group) => {
        const selected = group.reactions.some((reaction) => reaction.userId === user.id)
        return (
          <ReactionChip
            key={group.emoji}
            emoji={group.emoji}
            reactions={group.reactions}
            currentUserId={user.id}
            selected={selected}
            disabled={disabled || pendingEmoji === group.emoji}
            onToggle={() => void toggleReaction(group.emoji)}
          />
        )
      })}
      {!disabled && (
        <button
          data-manage=""
          ref={pickerAnchorRef}
          type="button"
          aria-label="Add reaction"
          aria-expanded={pickerOpen}
          onClick={() => setPickerOpen((open) => !open)}
          className="grid size-6 place-items-center rounded-full border border-border text-muted transition hover:border-accent/30 hover:text-ink"
        >
          <SmilePlus className="size-3.5" />
        </button>
      )}
      {pickerOpen && (
        <Popover anchorRef={pickerAnchorRef} open onClose={() => setPickerOpen(false)} side="top">
          <EmojiMartPicker
            onSelect={(emoji) => {
              setPickerOpen(false)
              void toggleReaction(emoji)
            }}
          />
        </Popover>
      )}
    </div>
  )
}
