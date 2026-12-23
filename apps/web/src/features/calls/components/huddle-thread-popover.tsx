import { useNavigate } from 'react-router'
import { X, ExternalLink } from 'lucide-react'
import { useChatStore } from '@/shared/lib/chat-store'

interface Props {
  huddleId: string
  conversationId: string
  onClose: () => void
}

export function HuddleThreadPopover({ huddleId, conversationId, onClose }: Props) {
  const navigate = useNavigate()
  const messages = useChatStore((s) => s.messages)

  const huddleMessage = messages.find(
    (m) =>
      m.messageType === 'HUDDLE_STARTED' &&
      (m.metadata as Record<string, unknown> | undefined)?.huddleId === huddleId,
  )

  const threadCount = huddleMessage?.threadReplyCount ?? 0

  function openThread() {
    if (!huddleMessage) {
      navigate(`/conversations/${conversationId}`)
      onClose()
      return
    }
    navigate(`/conversations/${conversationId}?message=${huddleMessage.id}&thread=1`)
    onClose()
  }

  return (
    <div className="h-full flex flex-col bg-[#18181b]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06] shrink-0">
        <div>
          <p className="text-xs font-semibold text-white/80">Thread</p>
          {threadCount > 0 && (
            <p className="text-[10px] text-white/40 mt-0.5">
              {threadCount} {threadCount === 1 ? 'reply' : 'replies'}
            </p>
          )}
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md text-white/40 hover:text-white/70 hover:bg-white/[0.06] transition-colors"
          aria-label="Close thread"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-3 px-4 text-center">
        {huddleMessage ? (
          <>
            <p className="text-[11px] text-white/50">
              {threadCount > 0
                ? `${threadCount} ${threadCount === 1 ? 'reply' : 'replies'} in this huddle thread`
                : 'No replies yet'}
            </p>
            <button
              onClick={openThread}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-[12px] text-white/70 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in conversation
            </button>
          </>
        ) : (
          <>
            <p className="text-[11px] text-white/40">Thread not loaded</p>
            <button
              onClick={openThread}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-[12px] text-white/70 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Go to conversation
            </button>
          </>
        )}
      </div>
    </div>
  )
}
