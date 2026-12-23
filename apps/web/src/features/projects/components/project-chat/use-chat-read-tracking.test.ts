// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import type { ChatMessage } from '@/shared/lib/chat-store'
import {
  markVisibleThreadRepliesRead,
  visibleCrossPostedThreadReplies,
} from './use-chat-read-tracking'

function message(overrides: Partial<ChatMessage>): ChatMessage {
  return {
    id: 'message-1',
    conversationId: 'conversation-1',
    senderId: 'user-2',
    content: 'hello',
    messageType: 'TEXT',
    sentAt: '2026-08-18T10:00:00.000Z',
    sender: null,
    reactions: [],
    ...overrides,
  }
}

describe('cross-posted thread read tracking', () => {
  it('returns only visible replies sent by another user', () => {
    expect(
      visibleCrossPostedThreadReplies(
        [
          message({
            id: 'visible-reply',
            parentMessageId: 'parent-1',
            alsoSendToMain: true,
          }),
          message({
            id: 'hidden-reply',
            parentMessageId: 'parent-2',
            alsoSendToMain: true,
          }),
          message({
            id: 'own-reply',
            senderId: 'viewer-1',
            parentMessageId: 'parent-3',
            alsoSendToMain: true,
          }),
        ],
        'viewer-1',
        (messageId) => messageId === 'visible-reply',
      ),
    ).toEqual([{ parentMessageId: 'parent-1', throughMessageId: 'visible-reply' }])
  })

  it('refreshes unread summaries after an acknowledged visible reply', async () => {
    const marked: string[] = []
    let refreshCount = 0

    await markVisibleThreadRepliesRead({
      replies: [
        { parentMessageId: 'parent-1', throughMessageId: 'reply-1' },
        { parentMessageId: 'parent-2', throughMessageId: 'reply-2' },
      ],
      markThreadRead: async (parentMessageId, throughMessageId) => {
        marked.push(`${parentMessageId}:${throughMessageId}`)
        return throughMessageId === 'reply-1'
      },
      onAdvanced: () => {
        refreshCount += 1
      },
    })

    expect(marked).toEqual(['parent-1:reply-1', 'parent-2:reply-2'])
    expect(refreshCount).toBe(1)
  })
})
