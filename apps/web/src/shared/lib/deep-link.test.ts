import { describe, expect, it } from 'vitest'
import { deepLinkFrom } from './deep-link'

describe('notification deep links', () => {
  it('opens an opportunity comment mention directly', () => {
    expect(
      deepLinkFrom({ type: 'OPPORTUNITY_COMMENT_MENTION', opportunityId: 'opportunity 1' }),
    ).toBe('/opportunities/opportunity%201')
  })
  it('routes meeting reminders with meeting ids to the meeting detail even when a conversation id exists', () => {
    expect(
      deepLinkFrom({
        type: 'MEETING_REMINDER',
        conversationId: 'conversation-1',
        meetingId: 'meeting-1',
      }),
    ).toBe('/meetings/meeting-1')
  })

  it('keeps ordinary conversation notifications routed to the conversation', () => {
    expect(
      deepLinkFrom({
        type: 'MESSAGE',
        conversationId: 'conversation-1',
        meetingId: 'meeting-1',
      }),
    ).toBe('/conversations/conversation-1')
  })

  it('routes standalone meeting payloads to the meeting detail', () => {
    expect(deepLinkFrom({ meetingId: 'meeting 1' })).toBe('/meetings/meeting%201')
  })

  it('opens a message-backed reminder at its exact thread reply', () => {
    expect(
      deepLinkFrom({
        type: 'CALENDAR_REMINDER',
        conversationId: 'conversation-1',
        messageId: 'message-1',
        parentMessageId: 'parent-1',
      }),
    ).toBe('/conversations/conversation-1?thread=parent-1&message=message-1')
  })

  it('opens a top-level message-backed reminder at its exact message', () => {
    expect(
      deepLinkFrom({
        type: 'CALENDAR_REMINDER',
        conversationId: 'conversation-1',
        messageId: 'message-1',
      }),
    ).toBe('/conversations/conversation-1?message=message-1')
  })

  it('keeps ordinary calendar reminders routed to Calendar', () => {
    expect(deepLinkFrom({ type: 'CALENDAR_REMINDER' })).toBe('/calendar')
  })
})
