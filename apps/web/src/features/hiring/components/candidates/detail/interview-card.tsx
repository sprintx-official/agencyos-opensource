import { Pencil } from 'lucide-react'
import type { InterviewDTO, QuestionInterviewType } from '../../../types'
import {
  INTERVIEW_STATUS_LABEL,
  INTERVIEW_STATUS_TAG,
  INTERVIEW_TYPE_LABEL,
  formatScheduled,
} from '../../interviews/interview-utils'

interface Props {
  interview: InterviewDTO
  isManager: boolean
  onEdit: (i: InterviewDTO) => void
  onReschedule: (i: InterviewDTO) => void
  onCancel: (i: InterviewDTO) => void
}

const TYPE_TAG: Record<QuestionInterviewType, string> = {
  CALL_INTERVIEW: 'bg-tag-blue text-tag-blue-text',
  TECHNICAL_INTERVIEW: 'bg-tag-purple text-tag-purple-text',
  FINAL_INTERVIEW: 'bg-tag-green text-tag-green-text',
}

const ICON = {
  width: 14,
  height: 14,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

function ClockIcon() {
  return (
    <svg {...ICON}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

function VideoIcon() {
  return (
    <svg {...ICON} width={12} height={12}>
      <path d="M23 7l-7 5 7 5V7z" />
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
    </svg>
  )
}

function RescheduleIcon() {
  return (
    <svg {...ICON} width={16} height={16}>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg {...ICON} width={16} height={16}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}

export function InterviewCard({ interview, isManager, onEdit, onReschedule, onCancel }: Props) {
  const active = interview.status === 'SCHEDULED' || interview.status === 'RESCHEDULED'
  const canEdit = isManager || active
  const canReschedule = isManager && active
  const canCancel = active

  return (
    <div className="border border-border rounded-xl p-4 hover:bg-warm/40 transition-colors">
      <div className="flex items-center gap-2 flex-wrap mb-3">
        <span className="text-muted">
          <ClockIcon />
        </span>
        <span className="text-base font-semibold text-ink">
          {formatScheduled(interview.scheduledAt)}
        </span>
        <span className="text-muted/60">•</span>
        <span className="text-sm text-muted">{interview.durationMinutes} minutes</span>
      </div>

      <div className="flex items-center gap-2 flex-wrap mb-3">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${TYPE_TAG[interview.type]}`}
        >
          {INTERVIEW_TYPE_LABEL[interview.type]}
        </span>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${INTERVIEW_STATUS_TAG[interview.status]}`}
        >
          {INTERVIEW_STATUS_LABEL[interview.status]}
        </span>
      </div>

      <div className="space-y-1 text-xs text-muted">
        <div>
          <span className="text-muted/70">Interviewer:</span>{' '}
          <span className="text-ink">{interview.interviewerName ?? '—'}</span>
        </div>
        {interview.location && (
          <div>
            <span className="text-muted/70">Location:</span>{' '}
            <span className="text-ink">{interview.location}</span>
          </div>
        )}
        {interview.meetingLink && (
          <div className="flex items-center gap-1.5">
            <span className="text-muted/70">
              <VideoIcon />
            </span>
            <span className="text-muted/70">Meeting:</span>
            <a
              href={interview.meetingLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent hover:underline"
            >
              Join Meeting
            </a>
          </div>
        )}
        {interview.feedback && (
          <div className="mt-2 pt-2 border-t border-border">
            <span className="text-muted/70">Feedback:</span>
            <p className="text-ink mt-1 whitespace-pre-wrap wrap-break-word">
              {interview.feedback}
            </p>
          </div>
        )}
        {interview.rating != null && (
          <div>
            <span className="text-muted/70">Rating:</span>{' '}
            <span className="text-ink">{interview.rating}/5</span>
          </div>
        )}
      </div>

      {(canEdit || canReschedule || canCancel) && (
        <div className="flex items-center gap-1 mt-3 pt-3 border-t border-border">
          {canEdit && (
            <button
              data-manage="hiring"
              type="button"
              onClick={() => onEdit(interview)}
              title={isManager ? 'Edit interview' : 'Feedback & rating'}
              className="p-2 rounded-lg text-muted hover:text-ink hover:bg-warm cursor-pointer transition-colors"
            >
              <Pencil size={16} />
            </button>
          )}
          {canReschedule && (
            <button
              data-manage="hiring"
              type="button"
              onClick={() => onReschedule(interview)}
              title="Reschedule interview"
              className="p-2 rounded-lg text-muted hover:text-ink hover:bg-warm cursor-pointer transition-colors"
            >
              <RescheduleIcon />
            </button>
          )}
          {canCancel && (
            <button
              data-manage="hiring"
              type="button"
              onClick={() => onCancel(interview)}
              title="Cancel interview"
              className="p-2 rounded-lg text-tag-red-text hover:bg-tag-red/40 cursor-pointer transition-colors"
            >
              <CloseIcon />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
