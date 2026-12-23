import { useState, useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useDropzone } from 'react-dropzone'
import { useAuthStore } from '@/shared/lib/auth'
import { useChatStore } from '@/shared/lib/chat-store'
import { useConversationSocket } from '@/features/projects/components/project-chat/use-conversation-socket'
import { useConversationCursors } from './use-conversation-cursors'
import { useConversationRead } from '@/shared/hooks/use-conversation-read'
import { GHAZI_USER_ID } from '@/features/projects/ghazi'
import { ChatHeader } from './chat-header'
import { chatMessagesUrl } from './chat-messages-url'
import { ChatMainPane } from './chat-main-pane'
import { ChatViewTabs } from './chat-view-tabs'
import { ChatWorkspaceView } from './chat-workspace-view'
import { useChatView } from './use-chat-view'
import { useChatDelete } from './use-chat-delete'
import { useMessageReferenceInvalidation } from './use-message-references'
import { useChatHandlers } from './use-chat-handlers'
import { useChatMessageSync } from './use-chat-message-sync'
import { useChatScroll } from './use-chat-scroll'
import { useChatReadTracking } from './use-chat-read-tracking'
import { useChatMembers } from './use-chat-members'
import { useChatMessageHighlight } from './use-chat-message-highlight'
import { useChatThreadParam } from './use-chat-thread-param'
import { useUnreadThreadNavigation } from './use-unread-thread-navigation'
import { DragOverlay } from './chat-overlays'
import { ProjectChatPanels } from './project-chat-panels'
import { useChatPanelState } from './use-chat-panel-state'
import { useActiveChatConversation } from './use-active-chat-conversation'

interface ProjectChatContentProps {
  conversationId: string
  projectId?: string
  projectName?: string
  channelTitle?: string
  dmTitle?: string
  canManageChannel?: boolean
  onRenameChannel?: (name: string) => void
  onBack?: () => void
  autoFocus?: boolean
  viewTabs?: boolean
}
export function ProjectChatContent({
  conversationId,
  projectId,
  projectName,
  channelTitle,
  dmTitle,
  canManageChannel,
  onRenameChannel,
  onBack,
  autoFocus,
  viewTabs,
}: ProjectChatContentProps) {
  const isProjectMode = !!projectId
  const isChannelMode = !isProjectMode && !!channelTitle
  const isDmMode = !isProjectMode && !isChannelMode && !!dmTitle
  const chatMessages = useChatStore((s) => s.messages)
  useActiveChatConversation(conversationId)
  const messages = useMemo(
    () => chatMessages.filter((message) => message.conversationId === conversationId),
    [chatMessages, conversationId],
  )
  const {
    editMessage,
    deleteMessage,
    toggleReaction,
    sendTyping,
    pinMessage,
    markRead,
    connectionStatus,
    ghaziTyping,
    askGhazi,
    markThreadRead,
  } = useConversationSocket(conversationId)
  useMessageReferenceInvalidation(conversationId)
  const { trigger: triggerReadCursor } = useConversationRead(conversationId)
  const { threadParentId, messageParam, setThreadParentId, setSearchParams, clearMessageParam } =
    useChatThreadParam()
  const panelState = useChatPanelState(setThreadParentId)
  const { views, activeView, setActiveView } = useChatView({
    enabled: viewTabs,
    isProjectMode,
    isDmMode,
    beforeChange: panelState.closeSidePanels,
  })
  const userId = useAuthStore((s) => s.user?.id)
  const role = useAuthStore((s) => s.user?.role)
  const authUser = useAuthStore((s) => s.user)
  const canRenameChannel = isChannelMode && canManageChannel
  const queryClient = useQueryClient()
  const refreshUnreadThreads = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['unread-threads', conversationId] })
  }, [conversationId, queryClient])
  const { members, chatMembers, dmOther, dmOtherOnline, onlineCount, membersAction } =
    useChatMembers({
      conversationId,
      projectId,
      isDmMode,
      isChannelMode,
      isProjectMode,
      userId,
      authUser,
      role,
      canManageChannel,
      onOpenMembers: panelState.openMembers,
    })
  const messagesUrl = chatMessagesUrl({ conversationId, projectId, isDmMode, isChannelMode })
  const { isLoading, hasMore, setHasMore, lastReadTimestampRef } = useChatMessageSync({
    conversationId,
    messagesUrl,
  })
  const {
    loadingMore,
    showScrollButton,
    setShowScrollButton,
    newMessageCount,
    setNewMessageCount,
    messagesEndRef,
    unreadDividerEl,
    scrollContainerRef,
    isAtBottomRef,
    isAtBottom,
    isScrollInitialized,
    handleScroll,
    scrollToBottom,
    loadOlderMessages,
  } = useChatScroll({
    conversationId,
    messages,
    messagesUrl,
    isLoading,
    hasMore,
    setHasMore,
    isChatViewActive: activeView === 'chat',
  })
  const { readSeqOf } = useConversationCursors(conversationId)
  useChatReadTracking({
    messages,
    readSeqOf,
    isAtBottomRef,
    scrollContainerRef,
    isAtBottom,
    isScrollInitialized,
    markRead,
    markThreadRead,
    onThreadRead: refreshUnreadThreads,
    triggerReadCursor,
  })
  const {
    handleSend,
    handleRetry,
    handleDiscardFailed,
    handleEdit,
    handlePin,
    handleToggleReaction,
  } = useChatHandlers({
    conversationId,
    editMessage,
    pinMessage,
    toggleReaction,
    scrollToBottom,
  })
  const handleDelete = useChatDelete(deleteMessage)
  const handleAskGhazi = useCallback(() => {
    void handleSend({
      content:
        '@Ghazi summarize only the latest update just added to this project — the newest client messages/content. Skip the full project recap.',
      mentions: [GHAZI_USER_ID],
    })
  }, [handleSend])

  const handleVerifyGhazi = useCallback((messageId: string) => askGhazi(messageId), [askGhazi])

  const pinnedMessages = messages.filter((m) => m.isPinned)

  const { highlightedMessageId, handleScrollToMessage, jumpToDate } = useChatMessageHighlight({
    messages,
    messageParam,
    threadParam: threadParentId,
    setSearchParams,
    loadOlderMessages,
  })
  const { unreadThreads, navigateToUnreadThread } = useUnreadThreadNavigation({
    conversationId,
    closeSidePanels: panelState.closeSidePanels,
    handleScrollToMessage,
    setSearchParams,
  })
  const [droppedFiles, setDroppedFiles] = useState<File[]>([])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: setDroppedFiles,
    noClick: true,
    noKeyboard: true,
  })

  const panels = {
    thread: threadParentId
      ? {
          scopeId: conversationId,
          projectId,
          conversationId,
          parentMessageId: threadParentId,
          highlightReplyId: messageParam,
          onHighlightDone: clearMessageParam,
          members: chatMembers,
          isDm: isDmMode,
          onSend: handleSend,
          onEdit: handleEdit,
          onDelete: handleDelete,
          onToggleReaction: handleToggleReaction,
          onTyping: sendTyping,
          onRetry: handleRetry,
          onDiscardFailed: handleDiscardFailed,
          onClose: () => setThreadParentId(null),
        }
      : null,
    members: panelState.showAddMember
      ? {
          channelMode: isChannelMode,
          projectMode: isProjectMode,
          conversationId,
          projectId,
          readOnly: !membersAction?.canManage,
          onClose: () => {
            panelState.setShowAddMember(false)
            void queryClient.invalidateQueries({ queryKey: ['chat-members', conversationId] })
          },
        }
      : null,
    settings: panelState.showSettings
      ? {
          open: true,
          conversationId,
          members,
          onManageMembers: panelState.openMembers,
          onClose: () => panelState.setShowSettings(false),
        }
      : null,
  }

  return (
    <div
      {...getRootProps()}
      className="flex h-full overflow-hidden rounded-xl border border-border bg-white relative"
    >
      <input {...getInputProps()} />

      {isDragActive && <DragOverlay />}

      <div className="flex-1 flex flex-col min-w-0">
        <ChatHeader
          connectionStatus={connectionStatus}
          onlineCount={onlineCount}
          showPinned={panelState.showPinned}
          chatActive={activeView === 'chat'}
          pinnedCount={pinnedMessages.length}
          showSearch={panelState.showSearch}
          searchEnabled={!!conversationId}
          conversationId={conversationId}
          projectId={projectId}
          projectName={projectName}
          channelTitle={channelTitle}
          dmTitle={dmTitle}
          dmOther={dmOther}
          dmOtherOnline={dmOtherOnline}
          canRename={canRenameChannel}
          onRename={onRenameChannel}
          onTogglePinned={() => {
            const next = !panelState.showPinned
            panelState.closeSidePanels()
            panelState.setShowPinned(next)
          }}
          onToggleSearch={() => {
            const next = !panelState.showSearch
            panelState.closeSidePanels()
            panelState.setShowSearch(next)
          }}
          onBack={onBack}
          onOpenDeliverables={() => setActiveView('deliverables')}
          flush={views.length > 1}
          membersAction={membersAction}
          settingsAction={
            isProjectMode || isChannelMode
              ? {
                  onOpen: () => {
                    panelState.closeSidePanels()
                    panelState.setShowSettings(true)
                  },
                }
              : undefined
          }
        />

        <ChatViewTabs views={views} active={activeView} onChange={setActiveView} />

        {activeView === 'chat' ? (
          <ChatMainPane
            conversationId={conversationId}
            projectId={projectId}
            isDmMode={isDmMode}
            autoFocus={autoFocus}
            ghaziTyping={ghaziTyping}
            members={chatMembers}
            search={{
              open: panelState.showSearch,
              onClose: () => panelState.setShowSearch(false),
              onScrollToMessage: handleScrollToMessage,
            }}
            pinned={{
              open: panelState.showPinned,
              messages: pinnedMessages,
              onClose: () => panelState.setShowPinned(false),
            }}
            unreadThreads={{
              replyCount: unreadThreads?.replyCount ?? 0,
              threadCount: unreadThreads?.threadCount ?? 0,
              onClick: () => {
                const first = unreadThreads?.threads[0]
                if (first) void navigateToUnreadThread(first)
              },
            }}
            scrollButton={{
              visible: showScrollButton,
              count: newMessageCount,
              onClick: () => {
                messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
                setShowScrollButton(false)
                setNewMessageCount(0)
              },
            }}
            scrollContainerRef={scrollContainerRef}
            isAtBottomRef={isAtBottomRef}
            composer={{
              onSend: handleSend,
              onTyping: sendTyping,
              droppedFiles,
              onDroppedFilesConsumed: () => setDroppedFiles([]),
            }}
            messageListProps={{
              conversationId,
              messages,
              members: chatMembers,
              isDm: isDmMode,
              canForward: true,
              projectId,
              isLoading,
              loadingMore,
              userId,
              highlightedMessageId,
              openThreadId: threadParentId,
              lastReadTimestamp: lastReadTimestampRef.current,
              onReply: (messageId: string, replyId?: string) => {
                if (replyId) {
                  void navigateToUnreadThread({
                    parentMessageId: messageId,
                    firstUnreadReplyId: replyId,
                    unreadReplyCount: 1,
                    firstUnreadAt: new Date().toISOString(),
                  })
                  return
                }
                panelState.closeSidePanels()
                setThreadParentId(messageId)
              },
              onJumpToMessage: handleScrollToMessage,
              onJumpToDate: jumpToDate,
              onToggleReaction: handleToggleReaction,
              onEdit: handleEdit,
              onDelete: handleDelete,
              onPin: handlePin,
              onRetry: handleRetry,
              onDiscardFailed: handleDiscardFailed,
              onAskGhazi: handleAskGhazi,
              onVerifyGhazi: handleVerifyGhazi,
              onScroll: handleScroll,
              scrollContainerRef,
              messagesEndRef,
              unreadDividerRef: (el: HTMLDivElement | null) => {
                unreadDividerEl.current = el
              },
            }}
          />
        ) : (
          <ChatWorkspaceView
            view={activeView}
            projectId={projectId}
            dmUserId={isDmMode ? dmOther?.id : undefined}
            dmUser={isDmMode ? dmOther : undefined}
            conversationId={conversationId}
          />
        )}
      </div>

      <ProjectChatPanels {...panels} />
    </div>
  )
}
