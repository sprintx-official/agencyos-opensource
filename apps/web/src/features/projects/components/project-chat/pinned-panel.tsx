import type { ChatMessage as ChatMessageType } from '@/shared/lib/chat-store'

interface PinnedPanelProps {
  messages: ChatMessageType[]
  onScrollTo: (id: string) => void
  onClose: () => void
}

export function PinnedPanel({ messages, onScrollTo, onClose }: PinnedPanelProps) {
  if (messages.length === 0) return null

  return (
    <div className="border-b border-border max-h-64 overflow-y-auto">
      <div className="px-4 py-1.5 text-[10px] text-muted font-medium uppercase tracking-wider border-b border-border bg-amber-50/50">
        {messages.length} pinned message{messages.length > 1 ? 's' : ''}
      </div>
      {messages.map((msg) => (
        <div
          key={msg.id}
          onClick={() => {
            onScrollTo(msg.id)
            onClose()
          }}
          className="px-4 py-2.5 hover:bg-warm transition-colors cursor-pointer border-b border-border last:border-b-0"
        >
          <div className="flex items-baseline justify-between gap-2 mb-0.5">
            <span className="text-xs font-medium text-ink">
              {msg.sender ? `${msg.sender.firstName} ${msg.sender.lastName}` : 'Unknown'}
            </span>
          </div>
          <p className="text-xs text-muted line-clamp-2">{msg.content}</p>
        </div>
      ))}
    </div>
  )
}
