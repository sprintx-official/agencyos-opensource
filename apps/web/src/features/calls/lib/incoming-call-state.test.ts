import { describe, expect, it } from 'vitest'
import { canAcceptIncomingCall } from './incoming-call-state'

describe('incoming call state decisions', () => {
  it('allows accepting when no active call or popout is present', () => {
    expect(canAcceptIncomingCall({ activeConversationId: null, windowConversationId: null })).toBe(
      true,
    )
  })

  it('blocks accepting while another active call is present', () => {
    expect(
      canAcceptIncomingCall({
        activeConversationId: 'conversation-1',
        windowConversationId: null,
        incomingConversationId: 'conversation-2',
      }),
    ).toBe(false)
  })

  it('blocks accepting while a popout call is present', () => {
    expect(
      canAcceptIncomingCall({
        activeConversationId: null,
        windowConversationId: 'conversation-1',
        incomingConversationId: 'conversation-2',
      }),
    ).toBe(false)
  })

  it('ignores duplicate incoming calls for the same active conversation', () => {
    expect(
      canAcceptIncomingCall({
        activeConversationId: 'conversation-1',
        windowConversationId: null,
        incomingConversationId: 'conversation-1',
      }),
    ).toBe(false)
  })
})
