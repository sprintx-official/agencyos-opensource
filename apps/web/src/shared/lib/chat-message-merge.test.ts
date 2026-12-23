import { describe, expect, it } from 'vitest'
import {
  CHAT_FEATURE_MATRIX,
  chatFeatureMatrixWireMessage,
} from '@/shared/lib/chat-feature-fixtures'
import { mergeChatMessages } from './chat-message-merge'
import type { ChatMessage } from './chat-store'

function msg(id: string, sequence: number, clientMessageId?: string): ChatMessage {
  return {
    id,
    conversationId: 'conversation-1',
    serverSeq: sequence,
    updatedSeq: sequence,
    clientMessageId,
    senderId: 'sender-1',
    content: id,
    messageType: 'TEXT',
    sentAt: `2026-06-09T08:00:${String(sequence).padStart(2, '0')}.000Z`,
    sender: null,
    reactions: [],
  }
}

describe('mergeChatMessages', () => {
  it('appends missed messages without duplicating existing ids', () => {
    expect(mergeChatMessages([msg('m1', 1), msg('m2', 2)], [msg('m2', 2), msg('m3', 3)])).toEqual([
      msg('m1', 1),
      msg('m2', 2),
      msg('m3', 3),
    ])
  })

  it('replaces optimistic messages by clientMessageId', () => {
    const optimistic = {
      ...msg('pending-1', 0, 'client-1'),
      metadata: { clientMessageId: 'client-1' },
    }

    expect(mergeChatMessages([optimistic], [msg('server-1', 9, 'client-1')])).toEqual([
      msg('server-1', 9, 'client-1'),
    ])
  })

  it('keeps the confirmed server message when a queued optimistic row is re-added later', () => {
    const server = msg('server-1', 9, 'client-1')
    const optimistic = {
      ...msg('pending-1', 0, 'client-1'),
      metadata: { clientMessageId: 'client-1' },
    }

    expect(mergeChatMessages([server], [optimistic])).toEqual([server])
  })

  it('deduplicates pending plus already-present server rows when a late ack merges again', () => {
    const server = msg('server-1', 9, 'client-1')
    const optimistic = {
      ...msg('pending-1', 0, 'client-1'),
      metadata: { clientMessageId: 'client-1' },
    }

    expect(mergeChatMessages([optimistic, server], [server])).toEqual([server])
  })

  it('reconciles a feature-rich optimistic row with the server copy once', () => {
    const optimistic = {
      ...msg('pending-feature-1', 0, CHAT_FEATURE_MATRIX.clientMessageId),
      content: CHAT_FEATURE_MATRIX.formattedContent,
      metadata: {
        clientMessageId: CHAT_FEATURE_MATRIX.clientMessageId,
        mentions: CHAT_FEATURE_MATRIX.mentions,
        files: chatFeatureMatrixWireMessage.metadata.files,
      },
    }
    const server = {
      ...msg('message-feature-1', 77, CHAT_FEATURE_MATRIX.clientMessageId),
      content: CHAT_FEATURE_MATRIX.formattedContent,
      parentMessageId: CHAT_FEATURE_MATRIX.parentMessageId,
      threadReplyCount: 2,
      lastThreadReplyAt: '2026-06-09T08:05:00.000Z',
      metadata: chatFeatureMatrixWireMessage.metadata,
      reactions: [
        {
          id: 'reaction-1',
          messageId: 'message-feature-1',
          userId: 'sender-1',
          emoji: CHAT_FEATURE_MATRIX.reactionEmoji,
          user: {
            id: 'sender-1',
            firstName: 'Ayesha',
            lastName: 'Kerr',
          },
        },
      ],
    }

    expect(mergeChatMessages([optimistic], [server, server])).toEqual([server])
  })
})
