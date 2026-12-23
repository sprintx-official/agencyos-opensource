import { describe, expect, it } from 'vitest'
import { joinHuddleSchema } from './calls.schema'

describe('join huddle schema', () => {
  it.each(['audio', 'video'] as const)('accepts %s call intent', (kind) => {
    expect(joinHuddleSchema.parse({ conversationId: 'conversation-1', kind })).toEqual({
      conversationId: 'conversation-1',
      kind,
    })
  })

  it('rejects an unsupported call kind', () => {
    expect(
      joinHuddleSchema.safeParse({ conversationId: 'conversation-1', kind: 'screen-share' })
        .success,
    ).toBe(false)
  })
})
