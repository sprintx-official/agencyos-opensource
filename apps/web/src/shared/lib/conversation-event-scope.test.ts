import { describe, expect, it } from 'vitest'
import { shouldApplyConversationEvent } from './conversation-event-scope'

describe('shouldApplyConversationEvent', () => {
  it('accepts current-conversation and legacy unscoped events', () => {
    expect(shouldApplyConversationEvent('conversation-1', 'conversation-1')).toBe(true)
    expect(shouldApplyConversationEvent('conversation-1')).toBe(true)
    expect(shouldApplyConversationEvent('conversation-1', null)).toBe(true)
  })

  it('rejects events for a different conversation', () => {
    expect(shouldApplyConversationEvent('conversation-1', 'conversation-2')).toBe(false)
  })
})
