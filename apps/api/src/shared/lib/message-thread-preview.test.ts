import { describe, expect, it } from 'vitest'
import { withLatestThreadReply, withLatestThreadReplies } from './message-thread-preview'

describe('message thread preview', () => {
  it('flattens the one-row relation into latestThreadReply', () => {
    const latest = {
      sentAt: new Date('2026-08-21T13:11:00.000Z'),
      sender: {
        id: 'user-2',
        firstName: 'Maya',
        lastName: 'Avery',
        avatarUrl: 'avatar',
      },
    }

    expect(withLatestThreadReply({ id: 'parent-1', threadReplies: [latest] })).toEqual({
      id: 'parent-1',
      latestThreadReply: latest,
    })
  })

  it('uses null when a threaded parent has no available latest reply', () => {
    expect(withLatestThreadReplies([{ id: 'parent-1', threadReplies: [] }])).toEqual([
      { id: 'parent-1', latestThreadReply: null },
    ])
  })
})
