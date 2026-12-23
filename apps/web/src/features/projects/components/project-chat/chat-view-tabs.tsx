import { CHAT_VIEW_LABELS, type ChatView } from './chat-views'

interface ChatViewTabsProps {
  views: ChatView[]
  active: ChatView
  onChange: (view: ChatView) => void
}

export function ChatViewTabs({ views, active, onChange }: ChatViewTabsProps) {
  if (views.length < 2) return null

  return (
    <div
      role="tablist"
      aria-label="Conversation views"
      className="flex items-center gap-1 px-5 pb-0 border-b border-border bg-white overflow-x-auto"
    >
      {views.map((view) => (
        <button
          key={view}
          type="button"
          role="tab"
          aria-selected={active === view}
          onClick={() => onChange(view)}
          className={`-mb-px shrink-0 border-b-2 px-2 py-2 text-xs font-medium transition-colors ${
            active === view ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          {CHAT_VIEW_LABELS[view]}
        </button>
      ))}
    </div>
  )
}
