import { describe, expect, it } from 'vitest'
import { commentReactionSchema, createCommentSchema } from './task-comment'

describe('task comment validation', () => {
  it('trims valid comments and rejects blank or oversized comments', () => {
    expect(createCommentSchema.parse({ content: '  Confirmed on touch devices.  ' })).toEqual({
      content: 'Confirmed on touch devices.',
    })
    expect(createCommentSchema.safeParse({ content: '   ' }).success).toBe(false)
    expect(createCommentSchema.safeParse({ content: 'a'.repeat(4001) }).success).toBe(false)
  })

  it('accepts a compact emoji and rejects empty or oversized reaction values', () => {
    expect(commentReactionSchema.parse({ emoji: '👀' })).toEqual({ emoji: '👀' })
    expect(commentReactionSchema.safeParse({ emoji: '' }).success).toBe(false)
    expect(commentReactionSchema.safeParse({ emoji: 'x'.repeat(33) }).success).toBe(false)
  })

  it('accepts attachment-only comments and structured task references', () => {
    expect(
      createCommentSchema.safeParse({
        content: '',
        attachmentIds: ['11111111-1111-4111-8111-111111111111'],
      }).success,
    ).toBe(true)
    expect(
      createCommentSchema.safeParse({
        content: 'Review @@Task',
        references: [{ type: 'task', id: '22222222-2222-4222-8222-222222222222' }],
      }).success,
    ).toBe(true)
  })

  it('shares validation contracts across entity comment adapters', () => {
    const attachmentId = '11111111-1111-4111-8111-111111111111'

    expect(
      createCommentSchema.safeParse({ content: '', attachmentIds: [attachmentId] }).success,
    ).toBe(true)
    expect(createCommentSchema.safeParse({ content: 'hello' }).success).toBe(true)
    expect(commentReactionSchema.parse({ emoji: '👍' })).toEqual({ emoji: '👍' })
    expect(commentReactionSchema.safeParse({ emoji: '' }).success).toBe(false)
  })
})
