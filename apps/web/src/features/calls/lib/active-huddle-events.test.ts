import { describe, expect, it } from 'vitest'
import { shouldMountActiveHuddleEvents } from './active-huddle-events'

describe('active huddle event listener routing', () => {
  it('mounts globally when a huddle is active outside its conversation route', () => {
    expect(
      shouldMountActiveHuddleEvents({
        activeConversationId: 'conversation-1',
        pathname: '/projects/project-1',
      }),
    ).toBe(true)
  })

  it('does not mount globally when the conversation route already owns the socket events', () => {
    expect(
      shouldMountActiveHuddleEvents({
        activeConversationId: 'conversation-1',
        pathname: '/conversations/conversation-1',
      }),
    ).toBe(false)
  })

  it('does not mount without an active huddle', () => {
    expect(
      shouldMountActiveHuddleEvents({
        activeConversationId: null,
        pathname: '/projects/project-1',
      }),
    ).toBe(false)
  })
})
