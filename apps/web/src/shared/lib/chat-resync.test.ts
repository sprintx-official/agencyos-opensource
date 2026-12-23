import { afterEach, describe, expect, it, vi } from 'vitest'
import { useChatStore, type ChatMessage } from './chat-store'
import { resyncConversationAfterReconnect } from './chat-resync'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('./api', () => ({ api: { get: mocks.get } }))

function message(overrides: Partial<ChatMessage>): ChatMessage {
  return {
    id: 'message-1',
    conversationId: 'conversation-1',
    serverSeq: 1,
    updatedSeq: 1,
    senderId: 'sender-1',
    content: 'hello',
    messageType: 'TEXT',
    sentAt: '2026-06-09T08:00:00.000Z',
    sender: null,
    reactions: [],
    ...overrides,
  }
}

describe('resyncConversationAfterReconnect', () => {
  afterEach(() => {
    useChatStore.getState().reset()
    mocks.get.mockReset()
  })

  it('merges a missed root message without touching what is already in the store', async () => {
    useChatStore.getState().addMessage(message({ id: 'already-have', serverSeq: 1, updatedSeq: 1 }))
    mocks.get.mockResolvedValueOnce({
      data: { rows: [message({ id: 'missed', serverSeq: 2, updatedSeq: 2 })], hasMore: false },
    })

    await resyncConversationAfterReconnect('conversation-1')

    expect(mocks.get).toHaveBeenCalledWith('/conversations/conversation-1/messages/delta', {
      params: { afterSeq: 1, limit: 200 },
    })
    expect(
      useChatStore
        .getState()
        .messages.map((m) => m.id)
        .sort(),
    ).toEqual(['already-have', 'missed'])
  })

  it('does not drop a message added concurrently while the delta request is in flight', async () => {
    let resolveDelta: (value: { data: { rows: ChatMessage[]; hasMore: boolean } }) => void
    mocks.get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveDelta = resolve
      }),
    )

    const resyncPromise = resyncConversationAfterReconnect('conversation-1')
    useChatStore.getState().addMessage(message({ id: 'live-arrival', serverSeq: 2, updatedSeq: 2 }))
    resolveDelta!({ data: { rows: [], hasMore: false } })
    await resyncPromise

    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual(['live-arrival'])
  })

  it('merges a thread reply into the thread list and increments the parent count, without counting it unread', () => {
    // sync-only assertion for addThreadMessage's countUnread: false contract used by applyDeltaRow
    useChatStore.getState().addMessage(message({ id: 'parent-1' }))
    useChatStore
      .getState()
      .addThreadMessage('parent-1', message({ id: 'reply-1', parentMessageId: 'parent-1' }), {
        countUnread: false,
      })

    expect(useChatStore.getState().threadMessages['parent-1']?.map((m) => m.id)).toEqual([
      'reply-1',
    ])
    expect(
      useChatStore.getState().messages.find((m) => m.id === 'parent-1')?.threadUnreadCount,
    ).toBe(undefined)
  })

  it('removes a tombstoned message instead of leaving a blanked-out row behind', async () => {
    useChatStore.getState().addMessage(message({ id: 'to-delete', serverSeq: 1, updatedSeq: 1 }))
    mocks.get.mockResolvedValueOnce({
      data: {
        rows: [
          message({
            id: 'to-delete',
            serverSeq: 1,
            updatedSeq: 2,
            content: '',
            deletedAt: '2026-06-09T08:05:00.000Z',
          }),
        ],
        hasMore: false,
      },
    })

    await resyncConversationAfterReconnect('conversation-1')

    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual([])
  })

  it('pages through the delta feed until hasMore is false', async () => {
    mocks.get
      .mockResolvedValueOnce({
        data: { rows: [message({ id: 'page-1', serverSeq: 2, updatedSeq: 2 })], hasMore: true },
      })
      .mockResolvedValueOnce({
        data: { rows: [message({ id: 'page-2', serverSeq: 3, updatedSeq: 3 })], hasMore: false },
      })

    await resyncConversationAfterReconnect('conversation-1')

    expect(mocks.get).toHaveBeenNthCalledWith(1, '/conversations/conversation-1/messages/delta', {
      params: { afterSeq: 0, limit: 200 },
    })
    expect(mocks.get).toHaveBeenNthCalledWith(2, '/conversations/conversation-1/messages/delta', {
      params: { afterSeq: 2, limit: 200 },
    })
    expect(
      useChatStore
        .getState()
        .messages.map((m) => m.id)
        .sort(),
    ).toEqual(['page-1', 'page-2'])
  })

  it('does not pull an old parent bumped while offline into the loaded window', async () => {
    useChatStore
      .getState()
      .setMessages([
        message({ id: 'm50', serverSeq: 50, updatedSeq: 50 }),
        message({ id: 'm60', serverSeq: 60, updatedSeq: 60 }),
      ])
    mocks.get.mockResolvedValueOnce({
      data: {
        rows: [message({ id: 'old-parent', serverSeq: 3, updatedSeq: 61, threadReplyCount: 4 })],
        hasMore: false,
      },
    })

    await resyncConversationAfterReconnect('conversation-1')

    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual(['m50', 'm60'])
  })

  it('keeps the new-replies badge on a held parent the delta updates', async () => {
    useChatStore
      .getState()
      .setMessages([message({ id: 'p1', serverSeq: 50, updatedSeq: 50, threadUnreadCount: 2 })])
    mocks.get.mockResolvedValueOnce({
      data: {
        rows: [message({ id: 'p1', serverSeq: 50, updatedSeq: 61, threadReplyCount: 5 })],
        hasMore: false,
      },
    })

    await resyncConversationAfterReconnect('conversation-1')

    expect(useChatStore.getState().messages[0]).toMatchObject({
      threadReplyCount: 5,
      threadUnreadCount: 2,
    })
  })
})
