import { useState, useEffect, useMemo, Suspense } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { lazyWithRetry as lazy } from '@/shared/lib/lazy-with-retry'
import { Spinner } from '@/shared/components/spinner'
import { usePinnedConversationsStore } from '@/features/conversations/pinned-conversations-store'
import type { ConversationInfo } from './types'
import { ConversationSidebar } from './components/conversation-sidebar'
import { ConversationDetailPane } from './components/conversation-detail-pane'
import type { ConversationFilter } from './components/sidebar-filter-pills'
import {
  ConversationContextMenu,
  type ContextMenuItem,
} from './components/conversation-context-menu'
import { useSidebarScopes } from './hooks'
import { useConversationActions, useMentionRows } from './use-conversation-actions'
import { ConfirmModal } from '@/shared/components/checklist/confirm-modal'
import { CreateChannelDialog } from '@/features/channels/components/create-channel-dialog'
import { ChannelShareDialog } from '@/features/channels/components/channel-share-dialog'
import {
  canCreateChannelForRole,
  canManageChannelForUser,
} from '@/features/channels/channel-permissions'

const MyDesk = lazy(() => import('@/features/my-desk').then((m) => ({ default: m.MyDesk })))

export function Conversations() {
  const { conversationId: urlConversationId } = useParams<{ conversationId?: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const targetMessageId = searchParams.get('message')
  const deskOpen = searchParams.has('desk')

  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState<string | null>(urlConversationId ?? null)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState<ConversationFilter>('all')
  const role = useAuthStore((s) => s.user?.role)
  const meId = useAuthStore((s) => s.user?.id)
  const isBuilder = role === 'BUILDER'

  const pinnedIds = usePinnedConversationsStore((s) => s.pinnedIds)

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const { conversations, isLoading, isRefetchingList, pagination } = useSidebarScopes({
    searchQuery,
    filter,
  })

  const { mentionRows, mentionedConversationIds } = useMentionRows(conversations)
  const { pin, unpin, markRead, rename, archive } = useConversationActions((archivedId) => {
    if (selectedId === archivedId) {
      setSelectedId(null)
      navigate('/conversations', { replace: true })
    }
  })

  const [manageMembersFor, setManageMembersFor] = useState<string | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<ConversationInfo | null>(null)

  const [contextMenu, setContextMenu] = useState<{
    conversation: ConversationInfo
    position: { x: number; y: number }
  } | null>(null)

  function handleContextMenu(conv: ConversationInfo, position: { x: number; y: number }) {
    setContextMenu({ conversation: conv, position })
  }

  const contextMenuItems: ContextMenuItem[] = (() => {
    if (!contextMenu) return []
    const conv = contextMenu.conversation
    const items: ContextMenuItem[] = [
      pinnedIds.has(conv.id)
        ? { label: 'Unpin', onClick: () => unpin.mutate(conv.id) }
        : { label: 'Pin', onClick: () => pin.mutate(conv.id) },
    ]
    if ((conv.unreadCount ?? 0) > 0) {
      items.push({ label: 'Mark as read', onClick: () => markRead.mutate(conv.id) })
    }
    items.push({
      label: 'Copy link',
      onClick: () => {
        void navigator.clipboard
          .writeText(`${window.location.origin}/conversations/${conv.id}`)
          .then(() => toast.success('Link copied'))
      },
    })
    if (canManageChannelForUser(conv, meId)) {
      items.push({ label: 'Manage members', onClick: () => setManageMembersFor(conv.id) })
      items.push({
        label: 'Archive channel',
        danger: true,
        onClick: () => setArchiveTarget(conv),
      })
    }
    return items
  })()

  useEffect(() => {
    setSelectedId(urlConversationId ?? null)
  }, [urlConversationId])

  function handleTargetScrolled() {
    const next = new URLSearchParams(searchParams)
    next.delete('message')
    setSearchParams(next, { replace: true })
  }

  const visibleConversations = useMemo(() => {
    let list = conversations
    if (filter === 'unread') list = list.filter((c) => (c.unreadCount ?? 0) > 0)
    else if (filter === 'pinned') list = list.filter((c) => pinnedIds.has(c.id))
    else if (filter === 'mentions') list = list.filter((c) => mentionedConversationIds.has(c.id))
    return list
  }, [conversations, filter, pinnedIds, mentionedConversationIds])

  const pinnedConversations = useMemo(
    () => visibleConversations.filter((c) => pinnedIds.has(c.id)),
    [visibleConversations, pinnedIds],
  )

  const unpinnedConversations = useMemo(
    () => visibleConversations.filter((c) => !pinnedIds.has(c.id)),
    [visibleConversations, pinnedIds],
  )

  const internalConversations = useMemo(
    () =>
      unpinnedConversations.filter(
        (c) => c.type === 'CHANNEL' || c.type === 'DIRECT' || c.type === 'PROJECT_CHAT',
      ),
    [unpinnedConversations],
  )

  const canCreateChannel = canCreateChannelForRole(role)
  const [showCreateChannel, setShowCreateChannel] = useState(false)

  const [selectedConv, setSelectedConv] = useState<ConversationInfo | null>(null)
  const canManageSelectedChannel = canManageChannelForUser(selectedConv, meId)
  useEffect(() => {
    if (!selectedId) {
      setSelectedConv(null)
      return
    }
    const found = conversations.find((c) => c.id === selectedId)
    if (found) setSelectedConv(found)
  }, [selectedId, conversations])

  function handleSelect(conv: ConversationInfo) {
    setSelectedId(conv.id)
    navigate(`/conversations/${conv.id}`, { replace: true })
  }

  function handleBack() {
    setSelectedId(null)
    navigate('/conversations', { replace: true })
  }

  function handleOpenDesk() {
    if (deskOpen) return
    setSelectedId(null)
    navigate('/conversations?desk=tasks', { replace: true })
  }

  function handleSelectByConversationId(id: string) {
    const conv = conversations.find((c) => c.id === id)
    if (conv) handleSelect(conv)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex flex-1 overflow-hidden">
        <ConversationSidebar
          isBuilder={isBuilder}
          isLoading={isLoading}
          isRefetchingList={isRefetchingList}
          selectedId={selectedId}
          selectedConv={selectedConv}
          searchInput={searchInput}
          searchQuery={searchQuery}
          filter={filter}
          visibleConversations={visibleConversations}
          pinnedConversations={pinnedConversations}
          internalConversations={internalConversations}
          pagination={pagination}
          canCreateChannel={canCreateChannel}
          mentionRows={mentionRows}
          mentionsCount={mentionedConversationIds.size}
          onSearchInput={setSearchInput}
          onFilter={setFilter}
          onSelect={handleSelect}
          onSelectByConversationId={handleSelectByConversationId}
          onContextMenu={handleContextMenu}
          onCreateChannel={() => setShowCreateChannel(true)}
          deskActive={deskOpen}
          onOpenDesk={handleOpenDesk}
        />

        {deskOpen ? (
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center bg-surface">
                <Spinner />
              </div>
            }
          >
            <MyDesk />
          </Suspense>
        ) : (
          <ConversationDetailPane
            selectedConv={selectedConv}
            meId={meId}
            canManageChannel={canManageSelectedChannel}
            targetMessageId={targetMessageId}
            onBack={handleBack}
            onRenameChannel={(id, name) => rename.mutate({ id, name })}
            onTargetScrolled={handleTargetScrolled}
          />
        )}
      </div>

      {contextMenu && (
        <ConversationContextMenu
          position={contextMenu.position}
          items={contextMenuItems}
          onClose={() => setContextMenu(null)}
        />
      )}

      <ConfirmModal
        open={archiveTarget !== null}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) archive.mutate(archiveTarget.id)
          setArchiveTarget(null)
        }}
        title="Archive channel"
        message={`Archive #${archiveTarget?.title ?? ''}?`}
        confirmLabel="Archive"
        danger
      />

      <ChannelShareDialog channelId={manageMembersFor} onClose={() => setManageMembersFor(null)} />

      <CreateChannelDialog open={showCreateChannel} onClose={() => setShowCreateChannel(false)} />
    </div>
  )
}
