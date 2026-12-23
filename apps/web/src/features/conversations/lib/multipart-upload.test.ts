import { describe, expect, it } from 'vitest'
import { getPartRanges } from './multipart-upload'

describe('getPartRanges', () => {
  it('splits a file into numbered byte ranges', () => {
    expect(getPartRanges(150, 64)).toEqual([
      { partNumber: 1, start: 0, end: 64 },
      { partNumber: 2, start: 64, end: 128 },
      { partNumber: 3, start: 128, end: 150 },
    ])
  })
})
