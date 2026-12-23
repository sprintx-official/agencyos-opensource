import { describe, expect, it } from 'vitest'
import {
  CHAT_FEATURE_MATRIX,
  chatFeatureMatrixSendPayload,
} from '@/shared/lib/chat-feature-fixtures'
import {
  outboxItemToMessage,
  outboxItemToSendPayload,
  shouldRetryOutboxSend,
  useChatOutbox,
  type OutboxItem,
} from './chat-outbox'

const baseItem: OutboxItem = {
  tempId: 'pending-123',
  conversationId: 'conversation-1',
  parentMessageId: 'parent-1',
  content: 'Ship it',
  mentions: { userIds: ['user-2'] },
  references: [{ type: 'doc', id: 'doc-1' }],
  fileAttachments: [
    {
      fileId: 'gif-1',
      fileName: 'wave.gif',
      fileSize: 1234,
      mimeType: 'image/gif',
      fileType: 'IMAGE',
      storageUrl: 'https://cdn.example/wave.gif',
      previewUrl: 'https://cdn.example/wave.gif',
      width: 480,
      height: 270,
    },
  ],
  createdAt: '2026-06-09T08:00:00.000Z',
}

const expectedFile = {
  fileId: 'gif-1',
  fileName: 'wave.gif',
  fileSize: 1234,
  mimeType: 'image/gif',
  fileType: 'IMAGE',
  storageUrl: 'https://cdn.example/wave.gif',
  previewUrl: 'https://cdn.example/wave.gif',
  width: 480,
  height: 270,
}

describe('outboxItemToSendPayload', () => {
  it('uses the persisted client message id when present', () => {
    expect(outboxItemToSendPayload({ ...baseItem, clientMessageId: 'web-message-1' })).toEqual({
      conversationId: 'conversation-1',
      content: 'Ship it',
      parentMessageId: 'parent-1',
      mentions: { userIds: ['user-2'] },
      references: [{ type: 'doc', id: 'doc-1' }],
      fileAttachments: [expectedFile],
      clientMessageId: 'web-message-1',
    })
  })

  it('falls back to tempId for older persisted outbox entries', () => {
    expect(outboxItemToSendPayload(baseItem).clientMessageId).toBe('pending-123')
  })

  it('preserves thread main-chat visibility across retries', () => {
    const item = { ...baseItem, alsoSendToMain: true }

    expect(outboxItemToSendPayload(item)).toMatchObject({ alsoSendToMain: true })
    expect(outboxItemToMessage(item, null)).toMatchObject({ alsoSendToMain: true })
  })
})

describe('useChatOutbox', () => {
  it('deduplicates enqueued items by clientMessageId', () => {
    useChatOutbox.setState({ items: [] })

    useChatOutbox.getState().enqueue({ ...baseItem, tempId: 'pending-1', clientMessageId: 'web-1' })
    useChatOutbox.getState().enqueue({ ...baseItem, tempId: 'pending-2', clientMessageId: 'web-1' })

    expect(useChatOutbox.getState().items).toHaveLength(1)
    expect(useChatOutbox.getState().items[0].tempId).toBe('pending-1')
  })

  it('dequeues stale persisted duplicates with the same clientMessageId', () => {
    useChatOutbox.setState({
      items: [
        { ...baseItem, tempId: 'pending-1', clientMessageId: 'web-1' },
        { ...baseItem, tempId: 'pending-2', clientMessageId: 'web-1' },
        { ...baseItem, tempId: 'pending-3', clientMessageId: 'web-2' },
      ],
    })

    useChatOutbox.getState().dequeue('pending-1')

    expect(useChatOutbox.getState().items.map((item) => item.tempId)).toEqual(['pending-3'])
  })
})

describe('outboxItemToMessage', () => {
  it('keeps the retry idempotency key on optimistic failed messages', () => {
    const message = outboxItemToMessage({ ...baseItem, clientMessageId: 'web-message-1' }, null)

    expect(message.metadata?.clientMessageId).toBe('web-message-1')
    expect(message.metadata?.files).toEqual([expectedFile])
    expect(message.messageType).toBe('FILE')
  })

  it('keeps the complete feature matrix in the optimistic web row', () => {
    const message = outboxItemToMessage(
      {
        tempId: 'pending-feature-1',
        clientMessageId: CHAT_FEATURE_MATRIX.clientMessageId,
        conversationId: CHAT_FEATURE_MATRIX.conversationId,
        parentMessageId: CHAT_FEATURE_MATRIX.parentMessageId,
        content: CHAT_FEATURE_MATRIX.formattedContent,
        mentions: CHAT_FEATURE_MATRIX.mentions,
        references: CHAT_FEATURE_MATRIX.references,
        fileAttachments: chatFeatureMatrixSendPayload.fileAttachments,
        createdAt: '2026-06-09T08:00:00.000Z',
      },
      null,
    )

    expect(outboxItemToSendPayload(messageToOutboxItem(message))).toMatchObject(
      chatFeatureMatrixSendPayload,
    )
    expect(message).toMatchObject({
      id: 'pending-feature-1',
      clientMessageId: CHAT_FEATURE_MATRIX.clientMessageId,
      conversationId: CHAT_FEATURE_MATRIX.conversationId,
      parentMessageId: CHAT_FEATURE_MATRIX.parentMessageId,
      content: CHAT_FEATURE_MATRIX.formattedContent,
      messageType: 'FILE',
      metadata: {
        clientMessageId: CHAT_FEATURE_MATRIX.clientMessageId,
        mentions: CHAT_FEATURE_MATRIX.mentions,
        references: CHAT_FEATURE_MATRIX.references,
        parentMessageId: CHAT_FEATURE_MATRIX.parentMessageId,
        files: chatFeatureMatrixSendPayload.fileAttachments,
      },
    })
  })
})

describe('shouldRetryOutboxSend', () => {
  it('keeps transport and unknown send failures queued for retry', () => {
    expect(shouldRetryOutboxSend({ ok: false })).toBe(true)
    expect(shouldRetryOutboxSend({ ok: false, error: 'timeout' })).toBe(true)
    expect(shouldRetryOutboxSend({ ok: false, error: 'send-failed' })).toBe(true)
  })

  it('does not retry permanent send rejections', () => {
    expect(shouldRetryOutboxSend({ ok: false, error: 'forbidden' })).toBe(false)
    expect(shouldRetryOutboxSend({ ok: false, error: 'invalid-payload' })).toBe(false)
    expect(shouldRetryOutboxSend({ ok: false, error: 'parent-not-found' })).toBe(false)
    expect(shouldRetryOutboxSend({ ok: false, error: 'bad-references:doc-1' })).toBe(false)
    expect(shouldRetryOutboxSend({ ok: false, error: 'client-message-id-collision' })).toBe(false)
    expect(shouldRetryOutboxSend({ ok: false, error: 'quoted-not-found' })).toBe(false)
  })
})

describe('quoted replies', () => {
  const quotingItem: OutboxItem = { ...baseItem, quotedMessageId: 'quoted-1' }

  it('sends the quoted message id to the server', () => {
    expect(outboxItemToSendPayload(quotingItem).quotedMessageId).toBe('quoted-1')
  })

  it('keeps the quote on the optimistic message so it renders before the ack', () => {
    expect(outboxItemToMessage(quotingItem, null).quotedMessageId).toBe('quoted-1')
  })

  it('leaves plain sends without a quote', () => {
    expect(outboxItemToSendPayload(baseItem).quotedMessageId).toBeUndefined()
    expect(outboxItemToMessage(baseItem, null).quotedMessageId).toBeUndefined()
  })
})

function messageToOutboxItem(message: ReturnType<typeof outboxItemToMessage>): OutboxItem {
  return {
    tempId: message.id,
    clientMessageId: message.clientMessageId ?? undefined,
    conversationId: message.conversationId,
    parentMessageId: message.metadata?.parentMessageId as string | undefined,
    content: message.content,
    mentions: message.metadata?.mentions,
    references: message.metadata?.references as OutboxItem['references'],
    fileAttachments: message.metadata?.files as OutboxItem['fileAttachments'],
    createdAt: message.sentAt,
  }
}
