import { describe, expect, it } from 'vitest'
import { notificationDeepLink, scheduledStartMeetingIdFromNotification } from './notification-click'
import type { ChatNotification } from './chat-store'

function notification(overrides: Partial<ChatNotification>): ChatNotification {
  return {
    id: 'notification-1',
    type: 'MEETING_REMINDER',
    title: 'Daily meeting is starting',
    body: 'Join the scheduled AgencyOS huddle',
    messageId: null as never,
    projectId: null,
    entityType: 'MEETING',
    entityId: 'meeting-1:start',
    isRead: false,
    createdAt: '2026-07-03T12:00:00.000Z',
    message: null,
    conversation: null,
    ...overrides,
  }
}

describe('notification click helpers', () => {
  it('detects scheduled meeting start notifications as joinable huddle notifications', () => {
    expect(scheduledStartMeetingIdFromNotification(notification({}))).toBe('meeting-1')
  })

  it('does not treat ordinary meeting reminders as scheduled huddle join clicks', () => {
    expect(
      scheduledStartMeetingIdFromNotification(
        notification({
          title: 'Meeting in 15 min',
          body: 'Daily meeting',
          entityId: 'meeting-1',
        }),
      ),
    ).toBeNull()
  })

  it('strips the scheduled-start suffix when routing meeting notifications', () => {
    expect(
      notificationDeepLink(
        notification({ conversation: { id: 'conversation-1', projectId: null, project: null } }),
      ),
    ).toBe('/meetings/meeting-1')
  })

  it('routes leave notifications to the leaves tab', () => {
    const leave = notification({
      type: 'LEAVE_REQUESTED',
      entityType: 'LEAVE_REQUEST',
      entityId: 'leave-1',
    })
    expect(notificationDeepLink(leave, 'HR')).toBe('/attendance?tab=leaves')
  })

  it('routes leave notifications to the admin page for Owners, who have no leaves tab', () => {
    const leave = notification({
      type: 'LEAVE_REQUESTED',
      entityType: 'LEAVE_REQUEST',
      entityId: 'leave-1',
    })
    expect(notificationDeepLink(leave, 'OWNER')).toBe('/leaves-admin')
  })

  it('routes task comment mentions to the task when the notification id includes the comment', () => {
    expect(
      notificationDeepLink(
        notification({
          type: 'TASK_COMMENT_MENTION',
          entityType: 'TASK',
          entityId: 'task-1:comment-1',
        }),
      ),
    ).toBe('/tasks/task-1')
  })

  it('routes opportunity comment mentions to the opportunity when the id includes the comment', () => {
    expect(
      notificationDeepLink(
        notification({
          type: 'OPPORTUNITY_COMMENT_MENTION',
          entityType: 'OPPORTUNITY',
          entityId: 'opportunity-1:comment-1',
        }),
      ),
    ).toBe('/opportunities/opportunity-1')
  })
})
