import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { CalendarEventInfo } from '@agencyos/types'
import { api, extractErrorMessage } from '@/shared/lib/api'
import { joinScheduledMeetingHuddle } from '../meetings/api'
import type { MeetingInfo } from '../meetings/types'
import type { CalendarItem } from './types'

export interface TeamUser {
  id: string
  firstName: string
  lastName: string
  avatarUrl?: string | null
  role: string
}

interface TimelineParams {
  start: string
  end: string
  sources: string
  assignedTo: 'me' | 'all'
  showCompleted: boolean
}

export function useCalendarTimeline(p: TimelineParams) {
  return useQuery<CalendarItem[]>({
    queryKey: ['calendar-timeline', p.start, p.end, p.sources, p.assignedTo, p.showCompleted],
    queryFn: () =>
      api
        .get('/calendar/timeline', {
          params: {
            start: p.start,
            end: p.end,
            sources: p.sources || undefined,
            assignedTo: p.assignedTo,
            showCompleted: String(p.showCompleted),
          },
        })
        .then((r) => r.data.data),
  })
}

export function useReminderAssignees(enabled: boolean) {
  return useQuery<TeamUser[]>({
    queryKey: ['users', 'calendar-reminder-assignees'],
    queryFn: async () =>
      (await api.get('/users?status=ACTIVE&role=OWNER&role=BD&role=HR&role=BUILDER')).data.data,
    enabled,
  })
}

export function useDeleteCalendarEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/calendar/events/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-timeline'] })
      toast.success('Deleted')
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to delete')),
  })
}

export function useToggleCalendarTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ taskId, isCompleted }: { taskId: string; isCompleted: boolean }) => {
      await api.patch(`/tasks/${taskId}`, { status: isCompleted ? 'TODO' : 'DONE' })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendar-timeline'] }),
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to update task')),
  })
}

export function useJoinScheduledHuddle(
  onJoined: (data: { conversationId: string; huddleId: string }) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (meetingId: string) => joinScheduledMeetingHuddle(meetingId),
    onSuccess: (data) => {
      onJoined(data)
      queryClient.invalidateQueries({ queryKey: ['calendar-timeline'] })
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to join meeting huddle')),
  })
}

export async function fetchCalendarEvent(id: string): Promise<CalendarEventInfo> {
  return (await api.get(`/calendar/events/${id}`)).data.data
}

export async function fetchMeeting(id: string): Promise<MeetingInfo> {
  return (await api.get(`/meetings/${id}`)).data.data
}

interface ReminderPayload {
  title: string
  type: 'REMINDER' | 'TIME_BLOCK'
  startTime: string
  endTime: string
  isAllDay: boolean
  description: string
}

function toBody(data: ReminderPayload, assigneeIds: string[]) {
  return {
    ...data,
    startTime: new Date(data.startTime).toISOString(),
    endTime: new Date(data.endTime).toISOString(),
    description: data.description || undefined,
    assigneeIds,
  }
}

export function useSaveReminder(eventId: string | undefined, onDone: () => void) {
  const queryClient = useQueryClient()
  const isEdit = !!eventId
  return useMutation({
    mutationFn: async ({ data, assigneeIds }: { data: ReminderPayload; assigneeIds: string[] }) => {
      const body = toBody(data, assigneeIds)
      if (eventId) await api.put(`/calendar/events/${eventId}`, body)
      else await api.post('/calendar/events', body)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-timeline'] })
      toast.success(isEdit ? 'Reminder updated' : 'Reminder created')
      onDone()
    },
    onError: (err) =>
      toast.error(
        extractErrorMessage(
          err,
          isEdit ? 'Failed to update reminder' : 'Failed to create reminder',
        ),
      ),
  })
}
