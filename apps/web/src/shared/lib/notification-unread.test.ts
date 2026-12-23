import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useChatStore } from './chat-store'
import {
  applyConversationUnreadFromNotification,
  shouldIncrementBellUnread,
} from './notification-unread'

describe('notification conversation unread state', () => {
  beforeEach(() => {
    useChatStore.setState({ conversationUnreadCounts: {}, activeConversationId: null })
  })

  afterEach(() => {
    useChatStore.getState().reset()
  })

  it('increments the sidebar unread count for a notification outside the active conversation', () => {
    useChatStore.getState().setActiveConversation('conversation-1')

    applyConversationUnreadFromNotification({ conversationId: 'conversation-2' })

    expect(useChatStore.getState().conversationUnreadCounts).toEqual({
      'conversation-2': 1,
    })
  })

  it('does not mark the conversation unread while the recipient is actively viewing it', () => {
    useChatStore.getState().setActiveConversation('conversation-1')

    applyConversationUnreadFromNotification({ conversationId: 'conversation-1' })

    expect(useChatStore.getState().conversationUnreadCounts).toEqual({})
  })

  it('does not increment the bell unread count for an ordinary chat message', () => {
    expect(shouldIncrementBellUnread({ type: 'MESSAGE' })).toBe(false)
  })

  it('increments the bell unread count for a mention', () => {
    expect(shouldIncrementBellUnread({ type: 'MENTION' })).toBe(true)
  })
})
