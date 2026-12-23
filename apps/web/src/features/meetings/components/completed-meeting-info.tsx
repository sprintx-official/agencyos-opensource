import type { MeetingInfo } from '../types'
import { CompletedMeetingAttendeesSection } from './completed-meeting-attendees-section'

interface CompletedMeetingInfoProps {
  meeting: MeetingInfo
  canManage: boolean
}

export function CompletedMeetingInfo({ meeting, canManage }: CompletedMeetingInfoProps) {
  const actionItems = meeting.actionItems || []

  return (
    <div className="bg-white border border-border rounded-xl p-5 space-y-4">
      <CompletedMeetingAttendeesSection
        meeting={meeting}
        canManage={canManage}
        onSaved={() => undefined}
      />

      {actionItems.length > 0 && (
        <div>
          <p className="text-[11px] text-muted uppercase tracking-wider font-medium mb-2">
            Action items
          </p>
          <ul className="space-y-1.5">
            {actionItems.map((item) => (
              <li key={item.id} className="flex items-start gap-2 text-xs text-ink/80">
                <span
                  className={`mt-0.5 shrink-0 w-3.5 h-3.5 rounded border flex items-center justify-center ${
                    item.isCompleted
                      ? 'bg-tag-green text-tag-green-text border-transparent'
                      : 'border-border'
                  }`}
                >
                  {item.isCompleted && (
                    <svg
                      width="9"
                      height="9"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </span>
                <span className={item.isCompleted ? 'line-through text-muted' : ''}>
                  {item.title}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
