import { useEffect, useRef, useState } from 'react'
import { MessageSquarePlus } from 'lucide-react'
import { Spinner } from '@/shared/components/spinner'
import type { ConversationInfo } from '../types'
import type { ConversationFilter } from './sidebar-filter-pills'
import { SidebarFilterPills } from './sidebar-filter-pills'
import { PinnedSection } from './pinned-section'
import { MentionsSection } from './mentions-section'
import type { MentionRow } from './mentions-section'
import { InternalSection } from './internal-section'
import { MyDeskRow } from './my-desk-row'
import { DmPickerPopover } from './dm-picker-popover'
import type { ScopePagination } from '../hooks'

const FILTER_EMPTY_COPY: Record<Exclude<ConversationFilter, 'all'>, string> = {
  unread: "You're all caught up.",
  mentions: 'No mentions yet.',
  pinned: 'No pinned conversations.',
}

interface Props {
  isBuilder: boolean
  deskActive: boolean
  isLoading: boolean
  isRefetchingList: boolean
  selectedId: string | null
  selectedConv: ConversationInfo | null
  searchInput: string
  searchQuery: string
  filter: ConversationFilter
  visibleConversations: ConversationInfo[]
  pinnedConversations: ConversationInfo[]
  internalConversations: ConversationInfo[]
  pagination: ScopePagination
  canCreateChannel: boolean
  mentionRows: MentionRow[]
  mentionsCount: number
  onSearchInput: (v: string) => void
  onFilter: (v: ConversationFilter) => void
  onSelect: (conv: ConversationInfo) => void
  onSelectByConversationId: (id: string) => void
  onContextMenu: (conv: ConversationInfo, position: { x: number; y: number }) => void
  onCreateChannel: () => void
  onOpenDesk: () => void
}

export function ConversationSidebar({
  isBuilder,
  deskActive,
  isLoading,
  isRefetchingList,
  selectedId,
  selectedConv,
  searchInput,
  searchQuery,
  filter,
  visibleConversations,
  pinnedConversations,
  internalConversations,
  pagination,
  canCreateChannel,
  mentionRows,
  mentionsCount,
  onSearchInput,
  onFilter,
  onSelect,
  onSelectByConversationId,
  onContextMenu,
  onCreateChannel,
  onOpenDesk,
}: Props) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [createMenuOpen, setCreateMenuOpen] = useState(false)
  const createMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!createMenuOpen) return
    function handleClick(e: MouseEvent) {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target as Node)) {
        setCreateMenuOpen(false)
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setCreateMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [createMenuOpen])

  return (
    <div
      className={`w-full md:w-80 shrink-0 flex flex-col bg-white ${selectedConv ? 'hidden md:flex' : 'flex'}`}
    >
      <div className="px-4 pt-5 pb-2 shrink-0">
        <div className="flex items-center justify-between mb-4">
          <h1
            className="text-2xl text-ink leading-tight"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Conversations
          </h1>
          <div className="flex items-center gap-1">
            <div className="relative" ref={createMenuRef}>
              <button
                data-manage="conversations"
                type="button"
                onClick={() => {
                  if (canCreateChannel) setCreateMenuOpen((v) => !v)
                  else setPickerOpen((v) => !v)
                }}
                className="p-1.5 rounded hover:bg-zinc-100"
                title={canCreateChannel ? 'New chat' : 'New direct message'}
                aria-label={canCreateChannel ? 'New chat' : 'New direct message'}
              >
                <MessageSquarePlus className="size-4" />
              </button>
              {canCreateChannel && createMenuOpen && (
                <div className="absolute top-full right-0 mt-2 w-44 rounded-md border border-border bg-white shadow-lg z-40 py-1">
                  <button
                    data-manage="conversations"
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false)
                      onCreateChannel()
                    }}
                    className="w-full text-left px-3 py-1.5 text-sm hover:bg-warm text-ink"
                  >
                    New channel
                  </button>
                  <button
                    data-manage="conversations"
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false)
                      setPickerOpen(true)
                    }}
                    className="w-full text-left px-3 py-1.5 text-sm hover:bg-warm text-ink"
                  >
                    New DM
                  </button>
                </div>
              )}
              <DmPickerPopover open={pickerOpen} onClose={() => setPickerOpen(false)} />
            </div>
          </div>
        </div>

        <div className="relative">
          {isRefetchingList ? (
            <Spinner
              size="sm"
              className="absolute left-2 top-1/2 -translate-y-1/2 size-3.5 pointer-events-none"
            />
          ) : (
            <svg
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          )}
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchInput}
            onChange={(e) => onSearchInput(e.target.value)}
            className="w-full pl-7 pr-7 py-1.5 text-xs border border-border rounded-lg bg-surface focus:outline-none focus:border-ink/40 placeholder:text-muted text-ink"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => onSearchInput('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
              aria-label="Clear search"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        {!isBuilder && (
          <div className="pt-2">
            <SidebarFilterPills
              value={filter}
              onChange={onFilter}
              unreadCount={visibleConversations.filter((c) => (c.unreadCount ?? 0) > 0).length}
              mentionsCount={mentionsCount}
              pinnedCount={pinnedConversations.length}
            />
          </div>
        )}
      </div>

      <div className="shrink-0">
        <MyDeskRow active={deskActive} onClick={onOpenDesk} />
      </div>

      <div
        className={`flex-1 overflow-y-auto transition-opacity ${isRefetchingList ? 'opacity-60' : ''}`}
      >
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner />
          </div>
        ) : visibleConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 gap-3">
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              className="text-muted/40"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            {searchQuery ? (
              <p className="text-sm text-muted text-center">
                No conversations match &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : filter !== 'all' ? (
              <p className="text-sm text-muted text-center">{FILTER_EMPTY_COPY[filter]}</p>
            ) : (
              <>
                <p className="text-sm text-muted text-center">No conversations yet.</p>
                {canCreateChannel && (
                  <button
                    data-manage="conversations"
                    type="button"
                    onClick={onCreateChannel}
                    className="mt-1 inline-flex items-center gap-1.5 bg-ink text-surface text-xs font-medium px-3 py-1.5 rounded-lg hover:bg-accent transition-colors"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                    New channel
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          <>
            <MentionsSection rows={mentionRows} onSelect={onSelectByConversationId} />
            <PinnedSection
              conversations={pinnedConversations}
              selectedId={selectedId}
              onSelect={onSelect}
              onContextMenu={onContextMenu}
            />
            <InternalSection
              conversations={internalConversations}
              showHeading={pinnedConversations.length > 0}
              pagination={pagination}
              selectedId={selectedId}
              onSelect={onSelect}
              onContextMenu={onContextMenu}
            />
          </>
        )}
      </div>

      {visibleConversations.length > 0 && (
        <div className="px-4 py-2.5 border-t border-border shrink-0">
          <p className="text-[11px] text-muted">
            {visibleConversations.length} conversation
            {visibleConversations.length !== 1 ? 's' : ''}
          </p>
        </div>
      )}
    </div>
  )
}
