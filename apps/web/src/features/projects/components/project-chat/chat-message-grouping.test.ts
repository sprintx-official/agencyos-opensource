import { describe, expect, it } from 'vitest'
import type { ChatMessage } from '@/shared/lib/chat-store'
import { getChatMessageGroupingMode } from './chat-message-grouping'

function message(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'message-1',
    conversationId: 'conversation-1',
    senderId: 'sender-1',
    content: 'hello',
    messageType: 'TEXT',
    sentAt: '2026-08-21T13:00:00.000Z',
    sender: null,
    reactions: [],
    ...overrides,
  }
}

describe('getChatMessageGroupingMode', () => {
  const previous = message({ id: 'previous' })
  const current = message({ id: 'current', sentAt: '2026-08-21T13:02:00.000Z' })

  it('starts a group when the current message has replies', () => {
    expect(getChatMessageGroupingMode(previous, { ...current, threadReplyCount: 1 }, false)).toBe(
      'first',
    )
  })

  it('starts a group after a message with replies', () => {
    expect(getChatMessageGroupingMode({ ...previous, threadReplyCount: 1 }, current, false)).toBe(
      'first',
    )
  })

  it('continues an ordinary same-sender run within five minutes', () => {
    expect(getChatMessageGroupingMode(previous, current, false)).toBe('continuation')
  })
})
