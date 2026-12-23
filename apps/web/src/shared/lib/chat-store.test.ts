import { afterEach, describe, expect, it } from 'vitest'
import { useChatStore, type ChatMessage } from './chat-store'

function message(id: string, clientMessageId?: string | null): ChatMessage {
  return {
    id,
    conversationId: 'conversation-1',
    serverSeq: id.startsWith('server') ? 10 : null,
    updatedSeq: id.startsWith('server') ? 10 : null,
    clientMessageId,
    senderId: 'sender-1',
    content: id,
    messageType: 'TEXT',
    sentAt: id.startsWith('server') ? '2026-06-09T08:00:10.000Z' : '2026-06-09T08:00:00.000Z',
    sender: null,
    reactions: [],
  }
}

describe('chat store refetch reconciliation', () => {
  afterEach(() => {
    useChatStore.getState().reset()
  })

  it('replaces a pending root message when refetch returns the same clientMessageId', () => {
    useChatStore.getState().addPendingMessage(message('pending-1', 'client-1'), 'pending-1')

    useChatStore.getState().setMessages([message('server-1', 'client-1')])

    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual(['server-1'])
  })

  it('replaces a pending root message when a socket echo has the same clientMessageId', () => {
    useChatStore.getState().addPendingMessage(message('pending-1', 'client-1'), 'pending-1')

    useChatStore.getState().addMessage(message('server-1', 'client-1'))

    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual(['server-1'])
  })

  it('keeps one confirmed root message when ack arrives after the server row is already cached', () => {
    useChatStore.getState().addPendingMessage(message('pending-1', 'client-1'), 'pending-1')
    useChatStore.getState().addMessage(message('server-1', 'client-1'))

    useChatStore.getState().confirmMessage('pending-1', message('server-1', 'client-1'))

    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual(['server-1'])
  })

  it('replaces a pending root message when an update arrives with the same clientMessageId', () => {
    useChatStore.getState().addPendingMessage(message('pending-1', 'client-1'), 'pending-1')

    useChatStore.getState().updateMessage({ ...message('server-1', 'client-1'), isPinned: true })

    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual(['server-1'])
    expect(useChatStore.getState().messages[0]?.isPinned).toBe(true)
  })

  it('keeps a root update that arrives before the base socket message', () => {
    useChatStore.getState().updateMessage({ ...message('server-1', 'client-1'), isPinned: true })

    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual(['server-1'])
    expect(useChatStore.getState().messages[0]?.isPinned).toBe(true)
  })

  it('replaces a pending thread reply when refetch returns the same clientMessageId', () => {
    useChatStore
      .getState()
      .addPendingMessage(message('pending-1', 'client-1'), 'pending-1', 'parent-1')

    useChatStore.getState().setThreadMessages('parent-1', [message('server-1', 'client-1')])

    expect((useChatStore.getState().threadMessages['parent-1'] ?? []).map((m) => m.id)).toEqual([
      'server-1',
    ])
  })

  it('replaces a pending thread reply when a socket echo has the same clientMessageId', () => {
    useChatStore.getState().setMessages([message('parent-1')])
    useChatStore
      .getState()
      .addPendingMessage(message('pending-1', 'client-1'), 'pending-1', 'parent-1')

    useChatStore
      .getState()
      .addThreadMessage('parent-1', message('server-1', 'client-1'), { countUnread: false })

    expect((useChatStore.getState().threadMessages['parent-1'] ?? []).map((m) => m.id)).toEqual([
      'server-1',
    ])
    expect(
      useChatStore.getState().messages.find((m) => m.id === 'parent-1')?.threadReplyCount,
    ).toBe(1)
  })

  it('keeps one confirmed thread reply when ack arrives after the server row is already cached', () => {
    useChatStore.getState().setMessages([message('parent-1')])
    useChatStore
      .getState()
      .addPendingMessage(message('pending-1', 'client-1'), 'pending-1', 'parent-1')
    useChatStore
      .getState()
      .addThreadMessage('parent-1', message('server-1', 'client-1'), { countUnread: false })

    useChatStore.getState().confirmMessage('pending-1', message('server-1', 'client-1'), 'parent-1')

    expect((useChatStore.getState().threadMessages['parent-1'] ?? []).map((m) => m.id)).toEqual([
      'server-1',
    ])
  })

  it('replaces a pending thread reply when an update arrives with the same clientMessageId', () => {
    useChatStore.getState().setMessages([message('parent-1')])
    useChatStore
      .getState()
      .addPendingMessage(message('pending-1', 'client-1'), 'pending-1', 'parent-1')

    useChatStore.getState().updateMessage({
      ...message('server-1', 'client-1'),
      parentMessageId: 'parent-1',
      isPinned: true,
    })

    expect((useChatStore.getState().threadMessages['parent-1'] ?? []).map((m) => m.id)).toEqual([
      'server-1',
    ])
    expect(useChatStore.getState().threadMessages['parent-1']?.[0]?.isPinned).toBe(true)
  })

  it('clears transient typing indicators when the active conversation changes', () => {
    useChatStore.getState().setActiveConversation('conversation-1')
    useChatStore.getState().setTyping('user-2')

    expect(useChatStore.getState().getTypingUserIds()).toEqual(['user-2'])

    useChatStore.getState().setActiveConversation('conversation-2')

    expect(useChatStore.getState().getTypingUserIds()).toEqual([])
  })

  it('does not double-decrement a parent count when a thread delete socket echo arrives late', () => {
    useChatStore.getState().setMessages([{ ...message('parent-1'), threadReplyCount: 2 }])
    useChatStore.getState().setThreadMessages('parent-1', [
      { ...message('reply-1'), parentMessageId: 'parent-1' },
      { ...message('reply-2'), parentMessageId: 'parent-1' },
    ])

    useChatStore.getState().deleteMessage('reply-1', 'parent-1')
    useChatStore.getState().deleteMessage('reply-1', 'parent-1')

    expect(useChatStore.getState().threadMessages['parent-1']?.map((m) => m.id)).toEqual([
      'reply-2',
    ])
    expect(
      useChatStore.getState().messages.find((m) => m.id === 'parent-1')?.threadReplyCount,
    ).toBe(1)
  })

  it('updates the parent preview when a live thread reply arrives', () => {
    const sender = {
      id: 'sender-2',
      firstName: 'Maya',
      lastName: 'Avery',
      avatarUrl: 'avatar',
    }
    const reply = {
      ...message('reply-1'),
      parentMessageId: 'parent-1',
      sentAt: '2026-08-21T13:11:00.000Z',
      sender,
    }
    useChatStore.getState().setMessages([message('parent-1')])

    useChatStore.getState().addThreadMessage('parent-1', reply, { countUnread: false })

    expect(
      useChatStore.getState().messages.find((item) => item.id === 'parent-1')?.latestThreadReply,
    ).toEqual({ sentAt: reply.sentAt, sender })
  })

  it('does not regress the parent preview when an older reply arrives late', () => {
    const latest = {
      ...message('reply-latest'),
      parentMessageId: 'parent-1',
      sentAt: '2026-08-21T13:11:00.000Z',
    }
    const older = {
      ...message('reply-older'),
      parentMessageId: 'parent-1',
      sentAt: '2026-08-21T13:09:00.000Z',
    }
    useChatStore.getState().setMessages([message('parent-1')])

    useChatStore.getState().addThreadMessage('parent-1', latest, { countUnread: false })
    useChatStore.getState().addThreadMessage('parent-1', older, { countUnread: false })

    expect(
      useChatStore.getState().messages.find((item) => item.id === 'parent-1')?.latestThreadReply,
    ).toEqual({ sentAt: latest.sentAt, sender: latest.sender })
  })

  it('selects the prior cached preview when the latest reply is deleted', () => {
    const older = {
      ...message('reply-1'),
      parentMessageId: 'parent-1',
      sentAt: '2026-08-21T13:09:00.000Z',
    }
    const latest = {
      ...message('reply-2'),
      parentMessageId: 'parent-1',
      sentAt: '2026-08-21T13:11:00.000Z',
    }
    useChatStore.getState().setMessages([
      {
        ...message('parent-1'),
        threadReplyCount: 2,
        lastThreadReplyAt: latest.sentAt,
        latestThreadReply: { sentAt: latest.sentAt, sender: latest.sender },
      },
    ])
    useChatStore.getState().setThreadMessages('parent-1', [older, latest])

    useChatStore.getState().deleteMessage(latest.id, 'parent-1')

    const parent = useChatStore.getState().messages.find((item) => item.id === 'parent-1')
    expect(parent?.lastThreadReplyAt).toBe(older.sentAt)
    expect(parent?.latestThreadReply).toEqual({ sentAt: older.sentAt, sender: older.sender })
  })

  it('updates one cross-posted reply in the main timeline and thread cache', () => {
    const reply = {
      ...message('reply-1'),
      parentMessageId: 'parent-1',
      alsoSendToMain: true,
    }
    useChatStore.getState().setMessages([reply])
    useChatStore.getState().setThreadMessages('parent-1', [reply])

    useChatStore.getState().updateMessage({ ...reply, content: 'edited reply' })

    expect(useChatStore.getState().messages[0]?.content).toBe('edited reply')
    expect(useChatStore.getState().threadMessages['parent-1']?.[0]?.content).toBe('edited reply')
  })

  it('removes one cross-posted reply from the main timeline and thread cache', () => {
    const reply = {
      ...message('reply-1'),
      parentMessageId: 'parent-1',
      alsoSendToMain: true,
    }
    useChatStore.getState().setMessages([reply])
    useChatStore.getState().setThreadMessages('parent-1', [reply])

    useChatStore.getState().deleteMessage('reply-1', 'parent-1')

    expect(useChatStore.getState().messages).toEqual([])
    expect(useChatStore.getState().threadMessages['parent-1']).toEqual([])
  })

  it('shows one optimistic cross-posted reply in the main timeline and thread cache', () => {
    const reply = {
      ...message('pending-1', 'client-1'),
      parentMessageId: 'parent-1',
      alsoSendToMain: true,
    }

    useChatStore.getState().addPendingMessage(reply, reply.id, 'parent-1')

    expect(useChatStore.getState().messages.map((item) => item.id)).toEqual(['pending-1'])
    expect(useChatStore.getState().threadMessages['parent-1']?.map((item) => item.id)).toEqual([
      'pending-1',
    ])
  })

  it('keeps viewer-only fields when a socket update omits them', () => {
    const refs = [{ type: 'doc', id: 'd1' }] as unknown as ChatMessage['references']
    useChatStore
      .getState()
      .setMessages([
        { ...message('server-1'), threadUnreadCount: 2, references: refs, threadReplyCount: 3 },
      ])
    useChatStore.getState().updateMessage({ ...message('server-1'), threadReplyCount: 4 })
    expect(useChatStore.getState().messages[0]).toMatchObject({
      threadReplyCount: 4,
      threadUnreadCount: 2,
      references: refs,
    })
  })

  it('does not pull an unloaded older message into the window', () => {
    useChatStore.getState().setMessages([
      { ...message('server-5'), serverSeq: 50 },
      { ...message('server-6'), serverSeq: 60 },
    ])
    useChatStore
      .getState()
      .updateMessage({ ...message('server-old'), serverSeq: 3, updatedSeq: 70 })
    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual(['server-5', 'server-6'])
  })

  it('ignores an update older than the held row', () => {
    useChatStore
      .getState()
      .setMessages([{ ...message('server-1'), updatedSeq: 21, threadReplyCount: 6 }])
    useChatStore
      .getState()
      .updateMessage({ ...message('server-1'), updatedSeq: 20, threadReplyCount: 5 })
    expect(useChatStore.getState().messages[0]).toMatchObject({
      threadReplyCount: 6,
      updatedSeq: 21,
    })
  })

  it('drops the pending bubble when the send ack is a tombstone', () => {
    useChatStore.getState().addPendingMessage(message('pending-1', 'client-1'), 'pending-1')
    useChatStore.getState().confirmMessage('pending-1', {
      ...message('server-1', 'client-1'),
      content: '',
      deletedAt: '2026-11-29T10:00:00.000Z',
    })
    expect(useChatStore.getState().messages).toEqual([])
    expect(useChatStore.getState().pendingIds.has('pending-1')).toBe(false)
  })

  it('an update for a deleted message removes it and never adds it back', () => {
    useChatStore.getState().setMessages([message('server-1'), message('server-2')])
    useChatStore
      .getState()
      .updateMessage({ ...message('server-gone'), deletedAt: '2026-11-29T10:00:00.000Z' })
    useChatStore
      .getState()
      .updateMessage({ ...message('server-2'), deletedAt: '2026-11-29T10:00:00.000Z' })
    expect(useChatStore.getState().messages.map((m) => m.id)).toEqual(['server-1'])
  })
})
