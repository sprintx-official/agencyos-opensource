export const EXTERNAL_RECORDING_STATES = [
  'requested',
  'joining',
  'waiting_room',
  'joined_not_recording',
  'joined_recording',
  'joined_recording_paused',
  'joined_recording_permission_denied',
  'leaving',
  'post_processing',
  'importing',
  'completed',
  'failed',
] as const

export type ExternalRecordingState = (typeof EXTERNAL_RECORDING_STATES)[number]

export interface ExternalMeetingRecordingInfo {
  id: string
  state: ExternalRecordingState
  error: string | null
  canRetryImport: boolean
  updatedAt: string
}

export interface ExternalMeetingRecordingResponse {
  enabled: boolean
  recording: ExternalMeetingRecordingInfo | null
}

export interface QuickMeetingRecordingResponse extends ExternalMeetingRecordingResponse {
  meeting: {
    id: string
    title: string
    platform: 'GOOGLE_MEET' | 'ZOOM' | 'TEAMS'
    meetingLink: string
  }
}

export interface RecorderAvailability {
  enabled: boolean
  busy: boolean
  active: number
  limit: number
}
