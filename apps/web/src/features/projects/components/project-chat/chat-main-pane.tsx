import type { ComponentProps, RefObject } from 'react'
import type { ChatMessage, ChatUser } from '@/shared/lib/chat-store'
import { ChatComposer } from './chat-composer'
import { ChatMessageList } from './chat-message-list'
import { ChatSearch } from './chat-search'
import { PinnedPanel } from './pinned-panel'
import { TypingIndicator } from './typing-indicator'
import { ScrollToBottomButton, MentionJumpPill, UnreadThreadBanner } from './chat-overlays'

type ComposerProps = ComponentProps<typeof ChatComposer>

interface ChatMainPaneProps {
  conversationId: string
  projectId?: string
  isDmMode: boolean
  autoFocus?: boolean
  ghaziTyping?: boolean
  members: Array<{ user: ChatUser; isOnline: boolean }>
  messageListProps: ComponentProps<typeof ChatMessageList>
  search: { open: boolean; onClose: () => void; onScrollToMessage: (messageId: string) => void }
  pinned: { open: boolean; messages: ChatMessage[]; onClose: () => void }
  unreadThreads: { replyCount: number; threadCount: number; onClick: () => void }
  scrollButton: { visible: boolean; count: number; onClick: () => void }
  scrollContainerRef: RefObject<HTMLDivElement | null>
  isAtBottomRef: RefObject<boolean>
  composer: {
    onSend: ComposerProps['onSend']
    onTyping: ComposerProps['onTyping']
    droppedFiles: File[]
    onDroppedFilesConsumed: () => void
  }
}

export function ChatMainPane({
  conversationId,
  projectId,
  isDmMode,
  autoFocus,
  ghaziTyping,
  members,
  messageListProps,
  search,
  pinned,
  unreadThreads,
  scrollButton,
  scrollContainerRef,
  isAtBottomRef,
  composer,
}: ChatMainPaneProps) {
  return (
    <>
      {search.open && (
        <ChatSearch
          projectId={projectId}
          conversationId={conversationId}
          isDm={isDmMode}
          onClose={search.onClose}
          onScrollToMessage={search.onScrollToMessage}
        />
      )}

      {pinned.open && (
        <PinnedPanel
          messages={pinned.messages}
          onScrollTo={search.onScrollToMessage}
          onClose={pinned.onClose}
        />
      )}

      <UnreadThreadBanner
        replyCount={unreadThreads.replyCount}
        threadCount={unreadThreads.threadCount}
        onClick={unreadThreads.onClick}
      />

      <ChatMessageList {...messageListProps} />

      <MentionJumpPill scrollContainerRef={scrollContainerRef} isAtBottomRef={isAtBottomRef} />

      {scrollButton.visible && (
        <ScrollToBottomButton count={scrollButton.count} onClick={scrollButton.onClick} />
      )}

      <TypingIndicator members={members} ghaziTyping={ghaziTyping} />

      <div className="relative">
        <ChatComposer
          scopeId={conversationId}
          projectId={projectId}
          conversationId={conversationId}
          members={members}
          isDm={isDmMode}
          onSend={composer.onSend}
          onTyping={composer.onTyping}
          autoFocus={autoFocus}
          droppedFiles={composer.droppedFiles}
          onDroppedFilesConsumed={composer.onDroppedFilesConsumed}
        />
      </div>
    </>
  )
}
