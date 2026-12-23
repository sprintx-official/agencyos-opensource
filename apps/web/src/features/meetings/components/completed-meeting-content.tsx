import { Link } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import type { MeetingInfo } from '../types'
import { CompletedMeetingInfo } from './completed-meeting-info'
import { CompletedMeetingDetailsSection } from './completed-meeting-details-section'
import { CompletedMeetingRecording } from './completed-meeting-recording'
import { CompletedTranscriptPanel } from './completed-transcript-panel'
import { canManageMeeting } from './meeting-permissions'
import { getMeetingDetailBackPath } from './meeting-video-navigation'
import { MeetingWorkspaceRail } from './meeting-workspace'
import { MeetingSeriesActions } from './meeting-series-actions'
import { ExternalRecordingControls } from './external-recording-controls'

interface CompletedMeetingContentProps {
  meeting: MeetingInfo
  source: string | null
}

export function CompletedMeetingContent({ meeting, source }: CompletedMeetingContentProps) {
  const authUser = useAuthStore((state) => state.user)
  const canManage = canManageMeeting({
    userId: authUser?.id,
    role: authUser?.role,
    createdById: meeting.createdById,
  })

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link
          to={getMeetingDetailBackPath(source)}
          className="flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          {source === 'videos' ? 'Back to Videos' : 'Back to meetings'}
        </Link>
      </div>

      <CompletedMeetingDetailsSection meeting={meeting} canManage={canManage} onSaved={() => {}} />
      {meeting.scheduleId && <MeetingSeriesActions meeting={meeting} source={source} />}
      <ExternalRecordingControls meeting={meeting} canManage={canManage} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)] lg:items-start">
        <div className="space-y-4">
          <div className="aspect-video rounded-xl overflow-hidden bg-black">
            <CompletedMeetingRecording
              meetingId={meeting.id}
              recordingStorageKey={meeting.recordingStorageKey}
              recordingMimeType={meeting.recordingMimeType}
              canManage={canManage}
            />
          </div>
          <CompletedTranscriptPanel meeting={meeting} canManage={canManage} />

          <CompletedMeetingInfo meeting={meeting} canManage={canManage} />
        </div>

        <MeetingWorkspaceRail
          meeting={{
            ...meeting,
            agendaText: meeting.agendaText ?? meeting.schedule?.agendaText ?? meeting.sessionLabel,
          }}
          canManage={canManage}
        />
      </div>
    </div>
  )
}
