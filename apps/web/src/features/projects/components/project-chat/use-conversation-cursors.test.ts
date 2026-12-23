// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { readersOf } from './use-conversation-cursors'

const users = new Map([
  ['a', { id: 'a', firstName: 'A' }],
  ['b', { id: 'b', firstName: 'B' }],
  ['me', { id: 'me', firstName: 'Me' }],
]) as any

describe('readersOf', () => {
  it('lists members whose readSeq reached the message, excluding the sender', () => {
    const seqs = new Map([
      ['a', 10],
      ['b', 4],
      ['me', 12],
    ])
    expect(readersOf(5, 'me', seqs, users).map((r) => r.userId)).toEqual(['a'])
  })
  it('returns nothing for unsent messages', () => {
    expect(readersOf(null, 'me', new Map([['a', 10]]), users)).toEqual([])
  })
  it('skips readers with no known user', () => {
    expect(readersOf(1, 'me', new Map([['ghost', 9]]), users)).toEqual([])
  })
})
