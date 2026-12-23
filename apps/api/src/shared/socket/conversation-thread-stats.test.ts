import { describe, expect, it } from 'vitest'
import { parentStatsFromReplies } from './conversation-thread-stats'

describe('parentStatsFromReplies', () => {
  it('builds a thread parent repair payload from actual replies', () => {
    const earlier = new Date('2026-06-09T08:00:00.000Z')
    const later = new Date('2026-06-09T08:05:00.000Z')

    expect(parentStatsFromReplies([{ sentAt: later }, { sentAt: earlier }])).toEqual({
      threadReplyCount: 2,
      lastThreadReplyAt: later,
    })
  })

  it('clears the last reply timestamp when no replies remain', () => {
    expect(parentStatsFromReplies([])).toEqual({
      threadReplyCount: 0,
      lastThreadReplyAt: null,
    })
  })
})
