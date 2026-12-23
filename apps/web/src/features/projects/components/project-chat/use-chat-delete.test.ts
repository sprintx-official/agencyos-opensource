import { afterEach, describe, expect, it } from 'vitest'
import { useChatStore, type ChatMessage } from '@/shared/lib/chat-store'
import { restoreThread } from './use-chat-delete'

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

describe('restoreThread', () => {
  afterEach(() => {
    useChatStore.getState().reset()
  })

  it('restores the parent reply count when a thread delete is undone or fails', () => {
    useChatStore
      .getState()
      .setMessages([
        { ...message({ id: 'parent-1' }), threadReplyCount: 1, lastThreadReplyAt: null },
      ])
    useChatStore
      .getState()
      .setThreadMessages('parent-1', [message({ id: 'reply-1', parentMessageId: 'parent-1' })])

    useChatStore.getState().deleteMessage('reply-1', 'parent-1')
    restoreThread('parent-1', message({ id: 'reply-1', parentMessageId: 'parent-1' }))

    expect(useChatStore.getState().threadMessages['parent-1']?.map((m) => m.id)).toEqual([
      'reply-1',
    ])
    expect(
      useChatStore.getState().messages.find((m) => m.id === 'parent-1')?.threadReplyCount,
    ).toBe(1)
    expect(
      useChatStore.getState().messages.find((m) => m.id === 'parent-1')?.lastThreadReplyAt,
    ).toBe('2026-06-10T08:00:00.000Z')
  })

  it('does not increment the parent count if the reply is already restored', () => {
    useChatStore.getState().setMessages([{ ...message({ id: 'parent-1' }), threadReplyCount: 1 }])
    useChatStore
      .getState()
      .setThreadMessages('parent-1', [message({ id: 'reply-1', parentMessageId: 'parent-1' })])

    restoreThread('parent-1', message({ id: 'reply-1', parentMessageId: 'parent-1' }))

    expect(
      useChatStore.getState().messages.find((m) => m.id === 'parent-1')?.threadReplyCount,
    ).toBe(1)
  })

  it('keeps a newer parent last reply timestamp when restoring an older reply', () => {
    useChatStore.getState().setMessages([
      {
        ...message({ id: 'parent-1' }),
        threadReplyCount: 1,
        lastThreadReplyAt: '2026-06-10T09:00:00.000Z',
      },
    ])

    restoreThread(
      'parent-1',
      message({
        id: 'reply-1',
        parentMessageId: 'parent-1',
        sentAt: '2026-06-10T08:00:00.000Z',
      }),
    )

    expect(
      useChatStore.getState().messages.find((m) => m.id === 'parent-1')?.lastThreadReplyAt,
    ).toBe('2026-06-10T09:00:00.000Z')
  })

  it('promotes a later restored reply to the parent preview', () => {
    const sender = {
      id: 'sender-2',
      firstName: 'Maya',
      lastName: 'Avery',
      avatarUrl: 'avatar',
    }
    useChatStore.getState().setMessages([
      {
        ...message({ id: 'parent-1' }),
        threadReplyCount: 1,
        lastThreadReplyAt: '2026-06-10T08:00:00.000Z',
      },
    ])

    restoreThread(
      'parent-1',
      message({
        id: 'reply-2',
        parentMessageId: 'parent-1',
        sentAt: '2026-06-10T09:00:00.000Z',
        sender,
      }),
    )

    expect(
      useChatStore.getState().messages.find((item) => item.id === 'parent-1')?.latestThreadReply,
    ).toEqual({ sentAt: '2026-06-10T09:00:00.000Z', sender })
  })
})
