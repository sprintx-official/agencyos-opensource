import React from 'react'
import { MessageDateDivider } from './message-date-divider'
import { isSameDay, getSenderKey, type MessageInfo } from '../types'
import { MessageBubble, InlineTimeEditor } from './message-bubble'
import { SystemCard } from './message-attachments'
import { InlineCardForm } from './inline-card-form'

interface InlineFormState {
  mode: 'insert' | 'edit'
  position?: 'before' | 'after'
  insertType?: string
  anchorMsg?: MessageInfo
  msg?: MessageInfo
}

interface CtxMenuState {
  x: number
  y: number
  msg: MessageInfo
  type: 'message' | 'system'
}

interface MessageListProps {
  allMessages: MessageInfo[]
  loadingMore: boolean
  messageRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
  topSentinelRef: React.RefObject<HTMLDivElement | null>
  bottomRef: React.RefObject<HTMLDivElement | null>
  ctxMenu: CtxMenuState | null
  editingTimeMsgId: string | null
  editingContentMsgId: string | null
  inlineForm: InlineFormState | null
  salesChannelId: string | undefined
  teamMembers: { id: string; firstName: string; lastName: string }[]
  accountContacts: { id: string; name: string; email: string }[]
  onContextMenu: (e: React.MouseEvent, msg: MessageInfo, type: 'message' | 'system') => void
  onEditTimestamp: (messageId: string, sentAt: string) => Promise<void>
  onCancelTimestamp: () => void
  onUploadFile: (messageId: string, file: File) => Promise<void>
  onEditMessage: (messageId: string, content: string) => Promise<void>
  onCancelEditContent: () => void
  onInlineInsert: (payload: Record<string, unknown>) => Promise<void>
  onInlineEditCard: (msgId: string, payload: Record<string, unknown>) => Promise<void>
  onCancelInlineForm: () => void
}

function Spinner({ size = 4 }: { size?: number }) {
  return (
    <svg className={`animate-spin h-${size} w-${size} text-muted`} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  )
}

export function MessageList({
  allMessages,
  loadingMore,
  messageRefs,
  scrollContainerRef,
  topSentinelRef,
  bottomRef,
  ctxMenu,
  editingTimeMsgId,
  editingContentMsgId,
  inlineForm,
  salesChannelId,
  teamMembers,
  accountContacts,
  onContextMenu,
  onEditTimestamp,
  onCancelTimestamp,
  onUploadFile,
  onEditMessage,
  onCancelEditContent,
  onInlineInsert,
  onInlineEditCard,
  onCancelInlineForm,
}: MessageListProps) {
  return (
    <div
      ref={scrollContainerRef}
      className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-1 [overflow-anchor:auto]"
      style={{ background: '#FAFAF8' }}
    >
      <div ref={topSentinelRef} className="h-1" />
      {loadingMore && (
        <div className="flex justify-center pb-4">
          <Spinner size={4} />
        </div>
      )}

      {allMessages.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full gap-3 py-16">
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="text-muted/40"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <p className="text-sm text-muted">No messages in this conversation yet.</p>
        </div>
      ) : (
        (() => {
          const items: React.ReactNode[] = []
          let prevDate: string | null = null
          let prevSenderKey: string | null = null

          allMessages.forEach((msg, idx) => {
            const dateChanged = prevDate === null || !isSameDay(prevDate, msg.sentAt)
            if (dateChanged) {
              items.push(<MessageDateDivider key={`sep-${msg.id}`} date={msg.sentAt} />)
            }

            const senderKey = getSenderKey(msg)
            const nextMsg = allMessages[idx + 1]
            const isLastInGroup =
              !nextMsg ||
              getSenderKey(nextMsg) !== senderKey ||
              !isSameDay(msg.sentAt, nextMsg.sentAt)
            const isFirstInGroup = dateChanged || prevSenderKey !== senderKey

            if (msg.messageType === 'SYSTEM') {
              items.push(
                <div
                  key={msg.id}
                  ref={(el) => {
                    messageRefs.current[msg.id] = el
                  }}
                  className={`mt-2 ${ctxMenu?.msg.id === msg.id ? 'ring-1 ring-border rounded-lg bg-warm/50' : ''}`}
                  onContextMenu={(e) => onContextMenu(e, msg, 'system')}
                >
                  <SystemCard msg={msg} />
                  {editingTimeMsgId === msg.id && (
                    <div className="flex justify-center">
                      <InlineTimeEditor
                        msg={msg}
                        onSave={onEditTimestamp}
                        onCancel={onCancelTimestamp}
                      />
                    </div>
                  )}
                </div>,
              )
            } else {
              items.push(
                <div
                  key={msg.id}
                  id={`msg-${msg.id}`}
                  ref={(el) => {
                    messageRefs.current[msg.id] = el
                  }}
                  className={`transition-all ${isFirstInGroup && idx > 0 && !dateChanged ? 'mt-3' : 'mt-0.5'} ${ctxMenu?.msg.id === msg.id ? 'ring-1 ring-border rounded-lg bg-warm/50' : ''}`}
                  onContextMenu={(e) => onContextMenu(e, msg, 'message')}
                >
                  <MessageBubble
                    canReviewAgentAccess
                    msg={msg}
                    showAvatar={isLastInGroup}
                    showSenderName={isFirstInGroup}
                    onUploadFile={onUploadFile}
                    onEditMessage={onEditMessage}
                    salesChannelId={salesChannelId}
                    editingTimestamp={editingTimeMsgId === msg.id}
                    onSaveTimestamp={onEditTimestamp}
                    onCancelTimestamp={onCancelTimestamp}
                    triggerEdit={editingContentMsgId === msg.id}
                    onEditDone={onCancelEditContent}
                  />
                </div>,
              )
            }

            prevDate = msg.sentAt
            prevSenderKey = senderKey
          })

          return items
        })()
      )}

      {inlineForm && (
        <InlineCardForm
          mode={inlineForm.mode}
          insertType={inlineForm.insertType}
          position={inlineForm.position}
          anchorMsg={inlineForm.anchorMsg}
          msg={inlineForm.msg}
          teamMembers={teamMembers}
          accountContacts={accountContacts}
          onSave={async (payload) => {
            if (inlineForm.mode === 'insert') {
              await onInlineInsert(payload)
            } else if (inlineForm.msg) {
              await onInlineEditCard(inlineForm.msg.id, payload)
            }
          }}
          onCancel={onCancelInlineForm}
        />
      )}

      <div ref={bottomRef} />
    </div>
  )
}
