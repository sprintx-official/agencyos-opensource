import { ConversationCard } from './conversation-card'
import { LoadMoreButton } from './load-more-button'
import type { ScopePagination } from '../hooks'
import type { ConversationInfo } from '@agencyos/types'

interface Props {
  conversations: ConversationInfo[]
  pagination: ScopePagination
  selectedId: string | null
  showHeading?: boolean
  onSelect: (conv: ConversationInfo) => void
  onContextMenu: (conv: ConversationInfo, position: { x: number; y: number }) => void
}

export function InternalSection({
  conversations,
  pagination,
  selectedId,
  showHeading,
  onSelect,
  onContextMenu,
}: Props) {
  if (conversations.length === 0) return null

  return (
    <div className="pt-1">
      {showHeading && (
        <div className="px-3 pt-2 pb-0.5 text-[10px] uppercase tracking-wider font-semibold text-muted">
          All chats
        </div>
      )}
      {conversations.map((c) => (
        <ConversationCard
          key={c.id}
          conv={c}
          selected={c.id === selectedId}
          onClick={() => onSelect(c)}
          onContextMenu={(pos) => onContextMenu(c, pos)}
        />
      ))}
      {pagination.hasMore && (
        <LoadMoreButton onClick={pagination.onLoadMore} isFetching={pagination.isFetching} />
      )}
    </div>
  )
}
