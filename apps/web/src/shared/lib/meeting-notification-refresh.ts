import type { QueryClient } from '@tanstack/react-query'

interface MeetingNotificationPayload {
  meetingId?: string
}

type MeetingQueryClient = Pick<QueryClient, 'invalidateQueries'>

export function refreshMeetingQueriesFromNotification(
  queryClient: MeetingQueryClient,
  payload: MeetingNotificationPayload,
): boolean {
  const meetingId = payload.meetingId
  if (!meetingId) return false

  queryClient.invalidateQueries({ queryKey: ['meetings'] })
  queryClient.invalidateQueries({ queryKey: ['meetings', meetingId] })
  queryClient.invalidateQueries({ queryKey: ['meeting-recording-url', meetingId] })
  return true
}
