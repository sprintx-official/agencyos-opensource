export type NotificationCategory = 'Conversations' | 'Work' | 'Reminders' | 'Requests & approvals'

const conversationTypes = new Set([
  'MENTION',
  'THREAD_REPLY',
  'TASK_COMMENT_MENTION',
  'OPPORTUNITY_COMMENT_MENTION',
])

const reminderTypes = new Set([
  'MEETING_REMINDER',
  'CALENDAR_REMINDER',
  'TASK_DUE',
  'BLOCKER_DUE',
  'ATTENDANCE_CHECKOUT_MISSED',
])

const approvalTypes = new Set([
  'DOC_ACCESS_REQUEST',
  'WORK_BENCH_REQUESTED',
  'WORK_BENCH_REVIEWED',
  'WORK_REVIEW_ESCALATED',
  'LEAVE_REQUESTED',
  'LEAVE_APPROVED',
  'LEAVE_REJECTED',
  'LEAVE_REVOKED',
])

export function notificationCategory(type: string): NotificationCategory {
  if (conversationTypes.has(type)) return 'Conversations'
  if (reminderTypes.has(type)) return 'Reminders'
  if (approvalTypes.has(type)) return 'Requests & approvals'
  return 'Work'
}
