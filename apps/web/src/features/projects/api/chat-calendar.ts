import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { CalendarItem } from '@agencyos/types'
import type { BusyBlock } from '../components/project-chat/calendar-day-grid'

export function useProjectCalendarWeek(projectId: string, start: Date, end: Date) {
  return useQuery<CalendarItem[]>({
    queryKey: ['chat-calendar', 'project', projectId, start.toISOString()],
    queryFn: () =>
      api
        .get('/calendar/timeline', {
          params: {
            start: start.toISOString(),
            end: end.toISOString(),
            projectId,
            assignedTo: 'all',
          },
        })
        .then((r) => r.data.data),
  })
}

export function useMyCalendarDay(start: Date, end: Date) {
  return useQuery<CalendarItem[]>({
    queryKey: ['chat-calendar', 'mine', start.toISOString()],
    queryFn: () =>
      api
        .get('/calendar/timeline', {
          params: { start: start.toISOString(), end: end.toISOString(), assignedTo: 'me' },
        })
        .then((r) => r.data.data),
  })
}

export function useUserAvailability(userId: string, start: Date, end: Date) {
  return useQuery<Record<string, BusyBlock[]>>({
    queryKey: ['chat-calendar', 'availability', userId, start.toISOString()],
    queryFn: () =>
      api
        .get('/calendar/availability', {
          params: { userIds: userId, start: start.toISOString(), end: end.toISOString() },
        })
        .then((r) => r.data.data),
  })
}
