import { describe, expect, it } from 'vitest'
import { mergeCursor } from './cursor-merge'

describe('mergeCursor', () => {
  it('never lowers a cursor on a stale event', () => {
    const first = mergeCursor([], { userId: 'a', deliveredSeq: 10, readSeq: 9 })
    const next = mergeCursor(first, { userId: 'a', deliveredSeq: 5, readSeq: 4 })
    expect(next).toEqual([{ userId: 'a', deliveredSeq: 10, readSeq: 9 }])
  })
  it('treats read as delivered', () => {
    expect(mergeCursor([], { userId: 'a', deliveredSeq: 2, readSeq: 6 })[0].deliveredSeq).toBe(6)
  })
  it('keeps other users untouched', () => {
    const base = [{ userId: 'b', deliveredSeq: 1, readSeq: 1 }]
    expect(mergeCursor(base, { userId: 'a', deliveredSeq: 3, readSeq: 2 })).toHaveLength(2)
  })
})
