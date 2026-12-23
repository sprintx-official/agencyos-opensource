import { describe, expect, it } from 'vitest'
import { notificationCategory } from './notification-category'

describe('notificationCategory', () => {
  it.each([
    ['MENTION', 'Conversations'],
    ['THREAD_REPLY', 'Conversations'],
    ['TASK_COMMENT_MENTION', 'Conversations'],
    ['OPPORTUNITY_COMMENT_MENTION', 'Conversations'],
    ['TASK_ASSIGNED', 'Work'],
    ['BLOCKER_ASSIGNED', 'Work'],
    ['DELIVERABLE_COMPLETED', 'Work'],
    ['PROJECT_UPDATE', 'Work'],
    ['TASK_DUE', 'Reminders'],
    ['BLOCKER_DUE', 'Reminders'],
    ['MEETING_REMINDER', 'Reminders'],
    ['CALENDAR_REMINDER', 'Reminders'],
    ['ATTENDANCE_CHECKOUT_MISSED', 'Reminders'],
    ['DOC_ACCESS_REQUEST', 'Requests & approvals'],
    ['WORK_BENCH_REQUESTED', 'Requests & approvals'],
    ['LEAVE_APPROVED', 'Requests & approvals'],
    ['UNKNOWN_FUTURE_TYPE', 'Work'],
  ])('maps %s to %s', (type, expected) => {
    expect(notificationCategory(type)).toBe(expected)
  })
})
