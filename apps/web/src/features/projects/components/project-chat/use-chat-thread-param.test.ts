// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest'
import { useChatStore, type ChatMessage } from '@/shared/lib/chat-store'
import * as threadParam from './use-chat-thread-param'

function message(id: string, sentAt: string): ChatMessage {
  return {
    id,
    conversationId: 'conversation-1',
    senderId: 'user-2',
    content: id,
    messageType: 'TEXT',
    sentAt,
    sender: null,
    reactions: [],
  }
}

describe('old unread thread navigation', () => {
  afterEach(() => useChatStore.getState().reset())

  it('merges bounded context and opens the exact unread reply', async () => {
    const openUnreadThread = (
      threadParam as unknown as {
        openUnreadThread?: (input: {
          summary: { parentMessageId: string; firstUnreadReplyId: string }
          loadContext: () => Promise<{
            before: ChatMessage[]
            parent: ChatMessage
            after: ChatMessage[]
          }>
          setParams: (parentMessageId: string, replyId: string) => void
          scrollToParent: (parentMessageId: string) => void
          nextFrame: () => Promise<void>
        }) => Promise<void>
      }
    ).openUnreadThread
    let params: [string, string] | null = null
    let scrolledTo: string | null = null

    expect(openUnreadThread).toBeTypeOf('function')
    await openUnreadThread?.({
      summary: { parentMessageId: 'parent-old', firstUnreadReplyId: 'reply-1' },
      loadContext: async () => ({
        before: [message('before-1', '2026-08-01T08:00:00.000Z')],
        parent: message('parent-old', '2026-08-01T09:00:00.000Z'),
        after: [message('after-1', '2026-08-01T10:00:00.000Z')],
      }),
      setParams: (parentMessageId, replyId) => {
        params = [parentMessageId, replyId]
      },
      scrollToParent: (parentMessageId) => {
        scrolledTo = parentMessageId
      },
      nextFrame: async () => undefined,
    })

    expect(useChatStore.getState().messages.map((item) => item.id)).toEqual([
      'before-1',
      'parent-old',
      'after-1',
    ])
    expect(params).toEqual(['parent-old', 'reply-1'])
    expect(scrolledTo).toBe('parent-old')
  })
})
