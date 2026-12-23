import type { ChatMessage, ChatUser } from '@/shared/lib/chat-store'
import { useForwardMessageStore } from '@/features/forward-message/forward-message-store'
import { canConvertMessageToTask } from '@/features/message-to-task/message-to-task-eligibility'
import { useMessageToTaskStore } from '@/features/message-to-task/message-to-task-store'
import { canSetMessageReminder } from '@/features/message-reminders/message-reminder-eligibility'
import { useMessageReminderStore } from '@/features/message-reminders/message-reminder-store'
import { copyImageWithFeedback } from '@/shared/components/file-preview/copy-image-to-clipboard'
import { copyMessageWithFeedback } from './copy-message-to-clipboard'
import { MessageActions } from './message-actions'

interface ChatMessageContextMenuProps {
  message: ChatMessage
  projectId?: string
  members?: Array<{ user: ChatUser; isOnline: boolean }>
  position: { x: number; y: number; imageFileId?: string }
  isOwn: boolean
  isDm?: boolean
  isAi: boolean
  isPending: boolean
  isErrored: boolean
  canDelete: boolean
  canForward?: boolean
  userRole?: string | null
  onReply: (messageId: string, replyId?: string) => void
  onQuote: (messageId: string) => void
  onToggleReaction: (messageId: string, emoji: string) => void
  onPin?: (messageId: string, pin: boolean) => void
  onEdit: () => void
  onDelete: (messageId: string) => void
  onVerifyGhazi?: (messageId: string) => void
  onClose: () => void
}

export function ChatMessageContextMenu({
  message,
  projectId,
  members,
  position,
  isOwn,
  isDm,
  isAi,
  isPending,
  isErrored,
  canDelete,
  canForward,
  userRole,
  onReply,
  onQuote,
  onToggleReaction,
  onPin,
  onEdit,
  onDelete,
  onVerifyGhazi,
  onClose,
}: ChatMessageContextMenuProps) {
  const isAvailable = !isPending && !isErrored && !message.deletedAt
  const canForwardMessage = !!canForward && isAvailable && message.messageType !== 'SYSTEM'
  const canConvertToTask = canConvertMessageToTask(userRole, message, { isPending, isErrored })
  const canSetReminder = canSetMessageReminder(userRole, message, { isPending, isErrored })

  return (
    <MessageActions
      messageId={message.id}
      isPinned={message.isPinned}
      isOwn={isOwn}
      canDelete={canDelete}
      position={position}
      isDm={isDm}
      senderId={message.senderId}
      members={members}
      readReceipts={message.readReceipts}
      onQuote={onQuote}
      onToggleReaction={onToggleReaction}
      onCopyMessage={() => {
        void copyMessageWithFeedback(message.content)
      }}
      onCopyImage={
        position.imageFileId
          ? () => {
              void copyImageWithFeedback(position.imageFileId!)
            }
          : undefined
      }
      onReply={onReply}
      onPin={onPin}
      onEdit={onEdit}
      onDelete={onDelete}
      onForward={
        canForwardMessage
          ? () => useForwardMessageStore.getState().open(message, members)
          : undefined
      }
      onConvertToTask={
        canConvertToTask
          ? () => useMessageToTaskStore.getState().open(message, projectId)
          : undefined
      }
      onSetReminder={
        canSetReminder
          ? () =>
              useMessageReminderStore.getState().open({
                messageId: message.id,
                position,
                members: members?.map((member) => member.user) ?? [],
              })
          : undefined
      }
      onVerifyGhazi={!isAi && onVerifyGhazi ? () => onVerifyGhazi(message.id) : undefined}
      onClose={onClose}
    />
  )
}
