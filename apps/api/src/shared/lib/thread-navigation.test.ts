import { describe, expect, it } from 'vitest'
import * as threadReads from './thread-reads'
import { summarizeUnreadThreads } from './thread-reads'

describe('unread thread navigation', () => {
  it('groups unread replies by parent and orders the oldest unread first', () => {
    expect(
      summarizeUnreadThreads({
        viewerId: 'viewer-1',
        fallbackReadAt: new Date('2026-08-01T08:00:00.000Z'),
        parents: [
          { id: 'parent-new', threadReadAt: new Date('2026-08-02T08:00:00.000Z') },
          { id: 'parent-old', threadReadAt: null },
        ],
        replies: [
          {
            id: 'own-reply',
            parentMessageId: 'parent-old',
            senderId: 'viewer-1',
            createdAt: new Date('2026-08-01T09:00:00.000Z'),
          },
          {
            id: 'reply-1',
            parentMessageId: 'parent-old',
            senderId: 'user-2',
            createdAt: new Date('2026-08-01T10:00:00.000Z'),
          },
          {
            id: 'reply-2',
            parentMessageId: 'parent-old',
            senderId: 'user-3',
            createdAt: new Date('2026-08-01T11:00:00.000Z'),
          },
          {
            id: 'already-read',
            parentMessageId: 'parent-new',
            senderId: 'user-2',
            createdAt: new Date('2026-08-02T07:00:00.000Z'),
          },
          {
            id: 'reply-3',
            parentMessageId: 'parent-new',
            senderId: 'user-2',
            createdAt: new Date('2026-08-02T10:00:00.000Z'),
          },
        ],
      }),
    ).toEqual({
      replyCount: 3,
      threadCount: 2,
      threads: [
        {
          parentMessageId: 'parent-old',
          firstUnreadReplyId: 'reply-1',
          unreadReplyCount: 2,
          firstUnreadAt: '2026-08-01T10:00:00.000Z',
        },
        {
          parentMessageId: 'parent-new',
          firstUnreadReplyId: 'reply-3',
          unreadReplyCount: 1,
          firstUnreadAt: '2026-08-02T10:00:00.000Z',
        },
      ],
    })
  })

  it('advances a thread cursor through the selected reply without using wall-clock time', async () => {
    const advanceThreadRead = (
      threadReads as unknown as {
        advanceThreadRead?: (input: unknown, client: unknown) => Promise<boolean>
      }
    ).advanceThreadRead
    let savedAt: Date | undefined
    const client = {
      message: {
        findFirst: async () => ({ createdAt: new Date('2026-08-03T12:00:00.000Z') }),
      },
      threadRead: {
        findUnique: async () => ({ lastReadAt: new Date('2026-08-03T11:00:00.000Z') }),
        upsert: async (input: { update: { lastReadAt: Date } }) => {
          savedAt = input.update.lastReadAt
        },
      },
    }

    expect(advanceThreadRead).toBeTypeOf('function')
    await advanceThreadRead?.(
      {
        viewerId: 'viewer-1',
        conversationId: 'conversation-1',
        parentMessageId: 'parent-1',
        throughMessageId: 'reply-2',
      },
      client,
    )

    expect(savedAt?.toISOString()).toBe('2026-08-03T12:00:00.000Z')
  })

  it('loads unread summaries independently of the current message page', async () => {
    const listUnreadThreads = (
      threadReads as unknown as {
        listUnreadThreads?: (viewerId: string, conversationId: string, client: unknown) => unknown
      }
    ).listUnreadThreads
    const client = {
      conversationRead: {
        findUnique: async () => ({ lastReadAt: new Date('2026-08-01T08:00:00.000Z') }),
      },
      message: {
        findMany: async (input: { where: { parentMessageId: unknown } }) =>
          input.where.parentMessageId === null
            ? [
                {
                  id: 'parent-old',
                  lastThreadReplyAt: new Date('2026-08-01T10:00:00.000Z'),
                  threadReads: [],
                },
              ]
            : [
                {
                  id: 'reply-1',
                  parentMessageId: 'parent-old',
                  senderId: 'user-2',
                  createdAt: new Date('2026-08-01T10:00:00.000Z'),
                },
              ],
      },
    }

    expect(listUnreadThreads).toBeTypeOf('function')
    await expect(listUnreadThreads?.('viewer-1', 'conversation-1', client)).resolves.toEqual({
      replyCount: 1,
      threadCount: 1,
      threads: [
        {
          parentMessageId: 'parent-old',
          firstUnreadReplyId: 'reply-1',
          unreadReplyCount: 1,
          firstUnreadAt: '2026-08-01T10:00:00.000Z',
        },
      ],
    })
  })

  it('loads a bounded main-timeline context around an old thread parent', async () => {
    const getMessageContext = (
      threadReads as unknown as {
        getMessageContext?: (
          conversationId: string,
          parentMessageId: string,
          client: unknown,
          transform: (messages: unknown[]) => Promise<unknown[]>,
        ) => unknown
      }
    ).getMessageContext
    const parent = {
      id: 'parent-old',
      conversationId: 'conversation-1',
      parentMessageId: null,
      sentAt: new Date('2026-08-01T10:00:00.000Z'),
    }
    const client = {
      message: {
        findFirst: async () => parent,
        findMany: async (input: { orderBy: Array<{ sentAt: 'asc' | 'desc' }> }) =>
          input.orderBy[0].sentAt === 'desc'
            ? [
                { ...parent, id: 'before-near', sentAt: new Date('2026-08-01T09:00:00.000Z') },
                { ...parent, id: 'before-far', sentAt: new Date('2026-08-01T08:00:00.000Z') },
              ]
            : [{ ...parent, id: 'after-1', sentAt: new Date('2026-08-01T11:00:00.000Z') }],
      },
    }

    expect(getMessageContext).toBeTypeOf('function')
    await expect(
      getMessageContext?.('conversation-1', 'parent-old', client, async (messages) => messages),
    ).resolves.toMatchObject({
      parent: { id: 'parent-old' },
      before: [{ id: 'before-far' }, { id: 'before-near' }],
      after: [{ id: 'after-1' }],
    })
  })
})
