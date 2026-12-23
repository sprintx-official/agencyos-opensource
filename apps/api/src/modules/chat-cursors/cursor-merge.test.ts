import { describe, expect, it } from 'vitest'
import { mergeCursor } from './cursor-merge'

const zero = { deliveredSeq: 0, readSeq: 0 }

describe('mergeCursor', () => {
  it('advances delivered', () => {
    expect(mergeCursor(zero, { deliveredSeq: 5 }, 10)).toEqual({ deliveredSeq: 5, readSeq: 0 })
  })
  it('read implies delivered', () => {
    expect(mergeCursor(zero, { readSeq: 4 }, 10)).toEqual({ deliveredSeq: 4, readSeq: 4 })
  })
  it('never moves backwards', () => {
    expect(
      mergeCursor({ deliveredSeq: 8, readSeq: 6 }, { deliveredSeq: 3, readSeq: 2 }, 10),
    ).toBeNull()
  })
  it('caps at the conversation seq', () => {
    expect(mergeCursor(zero, { readSeq: 99 }, 10)).toEqual({ deliveredSeq: 10, readSeq: 10 })
  })
  it('returns null when unchanged', () => {
    expect(mergeCursor({ deliveredSeq: 5, readSeq: 5 }, { deliveredSeq: 5 }, 10)).toBeNull()
  })
})
