import { ConversationCard } from './conversation-card'
import type { ConversationInfo } from '../types'

interface Props {
  conversations: ConversationInfo[]
  selectedId: string | null
  onSelect: (conv: ConversationInfo) => void
  onContextMenu: (conv: ConversationInfo, position: { x: number; y: number }) => void
}

export function PinnedSection({ conversations, selectedId, onSelect, onContextMenu }: Props) {
  if (conversations.length === 0) return null
  return (
    <div className="pt-1">
      <div className="px-3 pt-1 pb-0.5 text-[10px] uppercase tracking-wider font-semibold text-muted">
        Pinned
      </div>
      {conversations.map((c) => (
        <ConversationCard
          key={c.id}
          conv={c}
          selected={c.id === selectedId}
          onClick={() => onSelect(c)}
          onContextMenu={(pos) => onContextMenu(c, pos)}
        />
      ))}
    </div>
  )
}
