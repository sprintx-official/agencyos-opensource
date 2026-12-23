import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useConversationRead } from '@/shared/hooks/use-conversation-read'
import { type ConversationInfo, type MessageInfo } from '../types'
import {
  fetchMessagePage,
  useAccountContacts,
  useMessageMutations,
  useMessagePage,
  useTeamMembers,
} from '../use-message-thread-data'
import { copyMessage } from '../lib/copy-message'
import { ContextMenu } from './context-menu'
import { EditConversationModal } from './edit-conversation-modal'
import { MessageThreadHeader } from './message-thread-header'
import { MessageList } from './message-list'

interface MessageThreadProps {
  conv: ConversationInfo
  targetMessageId?: string | null
  onTargetScrolled?: () => void
  onBack?: () => void
}

export function MessageThread({
  conv,
  targetMessageId,
  onTargetScrolled,
  onBack,
}: MessageThreadProps) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const topSentinelRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [cursor, setCursor] = useState<string | undefined>(undefined)
  const [allMessages, setAllMessages] = useState<MessageInfo[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const initialLoadDone = useRef(false)
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({})
  useConversationRead(conv.id)

  const missingFileCount = useMemo(() => {
    let count = 0
    for (const msg of allMessages) {
      const refs = (msg.metadata?.attachmentRefs as string[] | undefined) || []
      const uploaded = msg.attachments?.length || 0
      if (refs.length > uploaded) count += refs.length - uploaded
    }
    return count
  }, [allMessages])

  const firstMissingId = useMemo(() => {
    for (const msg of allMessages) {
      const refs = (msg.metadata?.attachmentRefs as string[] | undefined) || []
      const uploaded = msg.attachments?.length || 0
      if (refs.length > uploaded) return msg.id
    }
    return null
  }, [allMessages])

  const { data: teamMembers = [] } = useTeamMembers()
  const { data: accountContacts = [] } = useAccountContacts(conv.accountId)

  const [showEditConv, setShowEditConv] = useState(false)
  const [ctxMenu, setCtxMenu] = useState<{
    x: number
    y: number
    msg: MessageInfo
    type: 'message' | 'system'
  } | null>(null)
  const [editingTimeMsgId, setEditingTimeMsgId] = useState<string | null>(null)
  const [editingContentMsgId, setEditingContentMsgId] = useState<string | null>(null)
  const [inlineForm, setInlineForm] = useState<{
    mode: 'insert' | 'edit'
    position?: 'before' | 'after'
    insertType?: string
    anchorMsg?: MessageInfo
    msg?: MessageInfo
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const ctxTargetIdRef = useRef<string | null>(null)
  const insertFileInputRef = useRef<HTMLInputElement>(null)
  const pendingInsertRef = useRef<{ position: 'before' | 'after'; anchorMsg: MessageInfo } | null>(
    null,
  )

  function handleContextMenu(e: React.MouseEvent, msg: MessageInfo, type: 'message' | 'system') {
    e.preventDefault()
    setCtxMenu({ x: e.clientX, y: e.clientY, msg, type })
  }

  const { patchMessage, insertMessage, deleteMessage, insertFile, uploadFile } =
    useMessageMutations(conv.id, setAllMessages)

  async function handleEditTimestamp(id: string, sentAt: string) {
    await patchMessage(id, { sentAt }, 'Timestamp')
  }

  async function handleInlineInsert(payload: Record<string, unknown>) {
    const newMsg = await insertMessage(payload)
    if (!newMsg) return
    setInlineForm(null)
    setTimeout(() => {
      messageRefs.current[newMsg.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 100)
  }

  async function handleInlineEditCard(msgId: string, payload: Record<string, unknown>) {
    if (await patchMessage(msgId, payload, 'Card')) setInlineForm(null)
  }

  async function handleEditMessage(id: string, content: string) {
    await patchMessage(id, { content }, 'Message')
  }

  const handleEditSender = (
    id: string,
    update: { senderType?: string; externalSenderName?: string; senderId?: string },
  ) => patchMessage(id, update, 'Sender')

  function scrollToMessage(messageId: string) {
    const el = messageRefs.current[messageId]
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.classList.add('ring-2', 'ring-amber-300', 'rounded-lg')
      setTimeout(() => el.classList.remove('ring-2', 'ring-amber-300', 'rounded-lg'), 2000)
    }
  }

  const { data, isLoading } = useMessagePage(conv.id)

  useEffect(() => {
    setAllMessages([])
    setCursor(undefined)
    setHasMore(false)
    initialLoadDone.current = false
  }, [conv.id])

  useEffect(() => {
    if (data) {
      setAllMessages(data.messages)
      setHasMore(data.hasMore)
      if (data.messages.length > 0) setCursor(data.messages[0].sentAt)
    }
  }, [data])

  useEffect(() => {
    if (allMessages.length > 0 && !initialLoadDone.current) {
      initialLoadDone.current = true
      if (targetMessageId) {
        const timer = setTimeout(() => {
          const el = messageRefs.current[targetMessageId]
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' })
            el.classList.add('message-highlight')
            setTimeout(() => el.classList.remove('message-highlight'), 2000)
          }
          onTargetScrolled?.()
        }, 300)
        return () => clearTimeout(timer)
      }
      setTimeout(() => bottomRef.current?.scrollIntoView(), 50)
    }
  }, [allMessages, targetMessageId, onTargetScrolled])

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || !cursor) return
    setLoadingMore(true)
    try {
      const result = await fetchMessagePage(conv.id, cursor)
      setAllMessages((prev) => [...result.messages, ...prev])
      setHasMore(result.hasMore)
      if (result.messages.length > 0) setCursor(result.messages[0].sentAt)
    } finally {
      setLoadingMore(false)
    }
  }, [conv.id, cursor, hasMore, loadingMore])

  useEffect(() => {
    const sentinel = topSentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore()
      },
      { root: scrollContainerRef.current, threshold: 0.1 },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [loadMore])

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <svg className="animate-spin h-6 w-6 text-muted" viewBox="0 0 24 24" fill="none">
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <MessageThreadHeader
        conv={conv}
        missingFileCount={missingFileCount}
        onEdit={() => setShowEditConv(true)}
        onScrollToFirstMissing={() => firstMissingId && scrollToMessage(firstMissingId)}
        onBack={onBack}
      />

      <MessageList
        allMessages={allMessages}
        loadingMore={loadingMore}
        messageRefs={messageRefs}
        scrollContainerRef={scrollContainerRef}
        topSentinelRef={topSentinelRef}
        bottomRef={bottomRef}
        ctxMenu={ctxMenu}
        editingTimeMsgId={editingTimeMsgId}
        editingContentMsgId={editingContentMsgId}
        inlineForm={inlineForm}
        salesChannelId={conv.salesChannel?.id}
        teamMembers={teamMembers}
        accountContacts={accountContacts}
        onContextMenu={handleContextMenu}
        onEditTimestamp={handleEditTimestamp}
        onCancelTimestamp={() => setEditingTimeMsgId(null)}
        onUploadFile={uploadFile}
        onEditMessage={handleEditMessage}
        onCancelEditContent={() => setEditingContentMsgId(null)}
        onInlineInsert={handleInlineInsert}
        onInlineEditCard={handleInlineEditCard}
        onCancelInlineForm={() => setInlineForm(null)}
      />

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          const targetId = ctxTargetIdRef.current || allMessages[allMessages.length - 1]?.id
          if (file && targetId) uploadFile(targetId, file)
          if (e.target) e.target.value = ''
          ctxTargetIdRef.current = null
        }}
      />

      <input
        type="file"
        ref={insertFileInputRef}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          const pending = pendingInsertRef.current
          if (file && pending) insertFile(pending.position, pending.anchorMsg, file)
          if (e.target) e.target.value = ''
          pendingInsertRef.current = null
        }}
      />

      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          msgType={ctxMenu.type}
          msg={ctxMenu.msg}
          teamMembers={teamMembers}
          accountContacts={accountContacts}
          onClose={() => setCtxMenu(null)}
          onCopyMessage={() => copyMessage(ctxMenu.msg.content ?? '')}
          onEditContent={() => {
            if (ctxMenu.type === 'system') {
              setInlineForm({ mode: 'edit', msg: ctxMenu.msg })
            } else {
              setEditingContentMsgId(ctxMenu.msg.id)
            }
          }}
          onEditTimestamp={() => setEditingTimeMsgId(ctxMenu.msg.id)}
          onChangeSender={(update) => handleEditSender(ctxMenu.msg.id, update)}
          onAttachFile={() => {
            ctxTargetIdRef.current = ctxMenu.msg.id
            fileInputRef.current?.click()
          }}
          onInsert={(position, type) => {
            if (type === 'FILE') {
              pendingInsertRef.current = { position, anchorMsg: ctxMenu.msg }
              insertFileInputRef.current?.click()
            } else {
              setInlineForm({ mode: 'insert', position, insertType: type, anchorMsg: ctxMenu.msg })
            }
          }}
          onDelete={() => deleteMessage(ctxMenu.msg.id)}
        />
      )}

      <EditConversationModal
        open={showEditConv}
        onClose={() => setShowEditConv(false)}
        conv={conv}
      />
    </div>
  )
}
