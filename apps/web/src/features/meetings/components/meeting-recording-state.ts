import { LARGE_UPLOAD_MAX_BYTES } from '@agencyos/validation'
import { normalizeMeetingRecordingMimeType } from '../meeting-recording-mime'

type CompletedMeetingRecordingViewState =
  | 'player'
  | 'loading-existing'
  | 'unavailable-existing'
  | 'missing'

const MEETING_RECORDING_ALLOWED_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-matroska',
  'audio/webm',
  'audio/mp4',
])

export function getMeetingRecordingUrlQueryKey(
  meetingId: string | undefined,
  recordingStorageKey: string | null | undefined,
) {
  return ['meeting-recording-url', meetingId ?? null, recordingStorageKey ?? null] as const
}

export function getMeetingRecordingFileValidationError(input: {
  type?: string | null
  size?: number | null
}): string | null {
  const mimeType = normalizeMeetingRecordingMimeType(input.type)
  if (!mimeType || !MEETING_RECORDING_ALLOWED_MIME_TYPES.has(mimeType)) {
    return 'Only MP4, WebM, MOV, AVI, MKV, or audio recordings can be uploaded'
  }

  if (
    typeof input.size !== 'number' ||
    !Number.isFinite(input.size) ||
    input.size <= 0 ||
    input.size > LARGE_UPLOAD_MAX_BYTES
  ) {
    if (input.size === 0) return 'Recording file is empty'
    return 'Recording exceeds the 50 GB size limit'
  }

  return null
}

function hasMeetingRecordingPlaybackUrl(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

export function getCompletedMeetingRecordingViewState(input: {
  hasRecording: boolean
  recordingUrl?: string | null
  isUrlLoading: boolean
  isUrlError: boolean
}): CompletedMeetingRecordingViewState {
  if (!input.hasRecording) return 'missing'
  if (hasMeetingRecordingPlaybackUrl(input.recordingUrl)) return 'player'
  if (input.isUrlError) return 'unavailable-existing'
  if (input.isUrlLoading) return 'loading-existing'
  return 'unavailable-existing'
}
