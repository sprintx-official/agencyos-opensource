// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest'
import { useChatStore, type ChatMessage, type ChatUser } from '@/shared/lib/chat-store'
import {
  applyLocalEditedMessage,
  applyLocalPinnedState,
  applyLocalReactionToggle,
  buildOutboxItem,
} from './use-chat-handlers'

function message(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'message-1',
    conversationId: 'conversation-1',
    senderId: 'sender-1',
    content: 'hello',
    messageType: 'TEXT',
    sentAt: '2026-06-10T08:00:00.000Z',
    sender: null,
    reactions: [],
    ...overrides,
  }
}

const user: ChatUser = {
  id: 'user-1',
  firstName: 'Ayesha',
  lastName: 'Kerr',
  avatarUrl: null,
}

const noMentions = { userIds: [], everyone: false, here: false }

describe('web chat local action patches', () => {
  afterEach(() => {
    useChatStore.getState().reset()
  })

  it('patches an edited root message and returns a rollback snapshot', () => {
    useChatStore.getState().setMessages([message({ content: 'old body' })])

    const previous = applyLocalEditedMessage(
      'message-1',
      'edited body',
      noMentions,
      '2026-06-10T09:00:00.000Z',
    )

    expect(previous?.content).toBe('old body')
    expect(useChatStore.getState().messages[0]).toMatchObject({
      id: 'message-1',
      content: 'edited body',
      isEdited: true,
      editedAt: '2026-06-10T09:00:00.000Z',
    })
  })

  it('patches an edited thread reply in the thread cache', () => {
    useChatStore
      .getState()
      .setThreadMessages('parent-1', [
        message({ id: 'reply-1', parentMessageId: 'parent-1', content: 'old reply' }),
      ])

    applyLocalEditedMessage('reply-1', 'edited reply', noMentions, '2026-06-10T09:00:00.000Z')

    expect(useChatStore.getState().threadMessages['parent-1']?.[0]).toMatchObject({
      id: 'reply-1',
      content: 'edited reply',
      isEdited: true,
      editedAt: '2026-06-10T09:00:00.000Z',
    })
  })

  it('toggles the current user reaction locally and returns rollback reactions', () => {
    useChatStore.getState().setMessages([message()])

    const patch = applyLocalReactionToggle('message-1', '🔥', user)

    expect(patch).toEqual({ previousReactions: [], react: true })
    expect(useChatStore.getState().messages[0]?.reactions).toEqual([
      {
        id: 'local-message-1-user-1-🔥',
        messageId: 'message-1',
        userId: 'user-1',
        emoji: '🔥',
        user,
      },
    ])

    const removePatch = applyLocalReactionToggle('message-1', '🔥', user)

    expect(removePatch?.react).toBe(false)
    expect(useChatStore.getState().messages[0]?.reactions).toEqual([])
  })

  it('keeps main-chat visibility when building an offline thread reply', () => {
    expect(
      buildOutboxItem({
        conversationId: 'conversation-1',
        tempId: 'pending-1',
        createdAt: '2026-08-18T10:00:00.000Z',
        data: {
          content: 'Important update',
          parentMessageId: 'parent-1',
          alsoSendToMain: true,
        },
      }),
    ).toMatchObject({
      conversationId: 'conversation-1',
      parentMessageId: 'parent-1',
      alsoSendToMain: true,
      content: 'Important update',
    })
  })

  it('patches pinned state in root and thread caches', () => {
    useChatStore.getState().setMessages([message({ isPinned: false })])
    useChatStore
      .getState()
      .setThreadMessages('parent-1', [
        message({ id: 'reply-1', parentMessageId: 'parent-1', isPinned: false }),
      ])

    expect(applyLocalPinnedState('message-1', true)).toBe(false)
    expect(applyLocalPinnedState('reply-1', true)).toBe(false)

    expect(useChatStore.getState().messages[0]?.isPinned).toBe(true)
    expect(useChatStore.getState().threadMessages['parent-1']?.[0]?.isPinned).toBe(true)
  })
})
