import type { CalendarItem, CalendarItemSource } from '@agencyos/types'

export type { CalendarItem, CalendarItemSource }

export const SOURCE_COLORS: Record<CalendarItemSource, string> = {
  meeting: 'bg-blue-50 border-l-blue-500 text-blue-800',
  deliverable_real_deadline: 'bg-red-50 border-l-red-500 text-red-800',
  deliverable_internal_deadline: 'bg-orange-50 border-l-orange-500 text-orange-800',
  task: 'bg-purple-50 border-l-purple-500 text-purple-800',
  reminder: 'bg-gray-50 border-l-gray-400 text-gray-700',
  time_block: 'bg-green-50 border-l-green-500 text-green-800',
  interview: 'bg-teal-50 border-l-teal-500 text-teal-800',
}

export const SOURCE_DOT_COLORS: Record<CalendarItemSource, string> = {
  meeting: 'bg-blue-500',
  deliverable_real_deadline: 'bg-red-500',
  deliverable_internal_deadline: 'bg-orange-500',
  task: 'bg-purple-500',
  reminder: 'bg-gray-400',
  time_block: 'bg-green-500',
  interview: 'bg-teal-500',
}

export const SOURCE_LABELS: Record<CalendarItemSource, string> = {
  meeting: 'Meeting',
  deliverable_real_deadline: 'Account Deadline',
  deliverable_internal_deadline: 'Internal Deadline',
  task: 'Task',
  reminder: 'Reminder',
  time_block: 'Time Block',
  interview: 'Interview',
}

export type CalendarView = 'week' | 'month' | 'agenda'
