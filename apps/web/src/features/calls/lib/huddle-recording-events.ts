import { useHuddleStore } from '../store/huddle-store'
import { recordingStartedAtMs } from './huddle-recording-snapshot'

export interface RecordingStartedEvent {
  huddleId: string
  meetingId: string
  startedById: string
  meetingOwnerId?: string | null
  stoppable?: boolean
  startedAt?: string | null
}

export function applyRecordingStarted(data: RecordingStartedEvent): void {
  useHuddleStore.getState().setRecording({
    status: 'recording',
    meetingId: data.meetingId,
    startedById: data.startedById,
    meetingOwnerId: data.meetingOwnerId ?? null,
    stoppable: data.stoppable !== false,
    startedAt: recordingStartedAtMs(data.startedAt),
  })
}
