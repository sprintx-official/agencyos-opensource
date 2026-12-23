import { api } from '@/shared/lib/api'
import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import type {
  ConversationInfo,
  ExternalMeetingRecordingResponse,
  QuickMeetingRecordingResponse,
  RecorderAvailability,
} from '@agencyos/types'
import type {
  AccountContactOption,
  ClientOption,
  MeetingInfo,
  MeetingScheduleExceptionInfo,
  MeetingScheduleInfo,
  UserOption,
} from './types'
import type { MeetingProjectOption } from './components/meeting-entity-options'
import type { MeetingSchedulePayload } from './components/meeting-schedule-values'

export const meetingScheduleKeys = {
  all: ['meeting-schedules'] as const,
  detail: (id: string) => ['meeting-schedules', id] as const,
  exceptions: (month: string) => ['meeting-schedule-exceptions', month] as const,
}

type ScheduleQueryClient = Pick<QueryClient, 'invalidateQueries' | 'setQueriesData'>

interface ConversationPage {
  data: ConversationInfo[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

export function invalidateMeetingScheduleSaveQueries(
  queryClient: ScheduleQueryClient,
  schedule?: Pick<MeetingScheduleInfo, 'conversationId' | 'title'>,
): InfiniteData<ConversationPage> | undefined {
  let patched: InfiniteData<ConversationPage> | undefined
  if (schedule) {
    queryClient.setQueriesData<InfiniteData<ConversationPage>>(
      { queryKey: ['conversations'] },
      (current) => {
        if (!current) return current
        let changed = false
        const pages = current.pages.map((page) => {
          let pageChanged = false
          const data = page.data.map((conversation) => {
            if (
              conversation.id !== schedule.conversationId ||
              conversation.title === schedule.title
            ) {
              return conversation
            }
            pageChanged = true
            changed = true
            return { ...conversation, title: schedule.title }
          })
          return pageChanged ? { ...page, data } : page
        })
        patched = changed ? { ...current, pages } : current
        return patched
      },
    )
  }
  queryClient.invalidateQueries({ queryKey: meetingScheduleKeys.all })
  queryClient.invalidateQueries({ queryKey: ['meetings'] })
  queryClient.invalidateQueries({ queryKey: ['calendar-timeline'] })
  queryClient.invalidateQueries({ queryKey: ['conversations'] })
  return patched
}

interface ScheduledHuddleJoinInfo {
  conversationId: string
  huddleId: string
}

export async function fetchMeetingSchedules(): Promise<MeetingScheduleInfo[]> {
  const res = await api.get<{ data: MeetingScheduleInfo[] }>('/meetings/schedules')
  return res.data.data
}

export async function fetchMeetingSchedule(id: string): Promise<MeetingScheduleInfo> {
  const res = await api.get<{ data: MeetingScheduleInfo }>(`/meetings/schedules/${id}`)
  return res.data.data
}

export async function createMeetingSchedule(
  payload: MeetingSchedulePayload,
): Promise<MeetingScheduleInfo> {
  const res = await api.post<{ data: MeetingScheduleInfo }>('/meetings/schedules', payload)
  return res.data.data
}

export async function updateMeetingSchedule(
  id: string,
  payload: Partial<MeetingSchedulePayload>,
): Promise<MeetingScheduleInfo> {
  const res = await api.put<{ data: MeetingScheduleInfo }>(`/meetings/schedules/${id}`, payload)
  return res.data.data
}

export async function deleteMeetingSchedule(id: string): Promise<void> {
  await api.delete(`/meetings/schedules/${id}`)
}

export async function fetchMeetingScheduleExceptions(
  month: string,
): Promise<MeetingScheduleExceptionInfo[]> {
  const res = await api.get<{ data: MeetingScheduleExceptionInfo[] }>(
    '/meetings/schedules/exceptions',
    { params: { month } },
  )
  return res.data.data
}

export async function createGlobalMeetingScheduleException(input: {
  date: string
  reason: string
}): Promise<MeetingScheduleExceptionInfo> {
  const res = await api.post<{ data: MeetingScheduleExceptionInfo }>(
    '/meetings/schedules/exceptions/global',
    input,
  )
  return res.data.data
}

export async function deleteGlobalMeetingScheduleException(exceptionId: string): Promise<void> {
  await api.delete(`/meetings/schedules/exceptions/global/${exceptionId}`)
}

export async function createMeetingScheduleException(input: {
  scheduleId: string
  date: string
  reason: string
}): Promise<MeetingScheduleExceptionInfo> {
  const res = await api.post<{ data: MeetingScheduleExceptionInfo }>(
    `/meetings/schedules/${input.scheduleId}/exceptions`,
    { date: input.date, reason: input.reason },
  )
  return res.data.data
}

export async function deleteMeetingScheduleException(input: {
  scheduleId: string
  exceptionId: string
}): Promise<void> {
  await api.delete(`/meetings/schedules/${input.scheduleId}/exceptions/${input.exceptionId}`)
}

export async function joinScheduledMeetingHuddle(
  meetingId: string,
): Promise<ScheduledHuddleJoinInfo> {
  const res = await api.post<{ data: ScheduledHuddleJoinInfo }>(
    `/meetings/${meetingId}/join-huddle`,
  )
  return res.data.data
}

export async function updateMeetingWorkspace(
  meetingId: string,
  input: { agendaText?: string | null; notes?: string | null; keyOutcomes?: string | null },
) {
  const res = await api.patch(`/meetings/${meetingId}/workspace`, input)
  return res.data.data
}

export async function startMeeting(meetingId: string) {
  const res = await api.post(`/meetings/${meetingId}/start`)
  return res.data.data
}

export async function endMeeting(meetingId: string) {
  const res = await api.post(`/meetings/${meetingId}/end`)
  return res.data.data
}

interface MeetingListResponse {
  data: MeetingInfo[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

export async function fetchMeetingList(
  params: Record<string, string>,
): Promise<MeetingListResponse> {
  return (await api.get('/meetings', { params })).data
}

export async function fetchMeeting(id: string): Promise<MeetingInfo> {
  return (await api.get(`/meetings/${id}`)).data.data
}

export async function createMeeting(payload: unknown) {
  await api.post('/meetings', payload)
}

export async function updateMeeting(id: string, payload: unknown) {
  await api.put(`/meetings/${id}`, payload)
}

export async function deleteMeeting(id: string) {
  await api.delete(`/meetings/${id}`)
}

export async function fetchRecordingUrl(meetingId: string): Promise<string | null> {
  return (await api.get(`/meetings/${meetingId}/recording-url`)).data.data.url
}

export async function generateMeetingTranscript(meetingId: string) {
  await api.post(`/meetings/${meetingId}/transcript/generate`)
}

export async function saveMeetingTranscript(
  meetingId: string,
  payload: { transcript: string; keyOutcomes: string },
) {
  await api.put(`/meetings/${meetingId}/transcript`, payload)
}

export async function fetchMeetingUsers(): Promise<UserOption[]> {
  return (await api.get('/users')).data.data
}

export async function fetchMeetingClients(): Promise<ClientOption[]> {
  return (await api.get('/accounts/options')).data.data
}

export async function fetchMeetingProjects(): Promise<MeetingProjectOption[]> {
  return (await api.get('/projects/options')).data.data
}

export async function fetchAccountContacts(accountId: string): Promise<AccountContactOption[]> {
  return (await api.get(`/accounts/${accountId}/contacts`)).data.data
}

export async function fetchRecorderAvailability(): Promise<RecorderAvailability> {
  return (await api.get('/meetings/record-now')).data.data
}

export async function requestQuickRecording(body: {
  meetingLink: string
  requestId: string
}): Promise<QuickMeetingRecordingResponse> {
  return (await api.post('/meetings/record-now', body)).data.data
}

export async function fetchExternalRecording(
  meetingId: string,
): Promise<ExternalMeetingRecordingResponse> {
  return (await api.get(`/meetings/${meetingId}/external-recording`)).data.data
}

export async function manageExternalRecording(
  meetingId: string,
  action: 'send' | 'stop' | 'retry',
): Promise<ExternalMeetingRecordingResponse> {
  const suffix = action === 'send' ? '' : `/${action}`
  return (await api.post(`/meetings/${meetingId}/external-recording${suffix}`)).data.data
}
