import { Pencil } from 'lucide-react'
import type { InterviewDTO } from '../../types'
import {
  INTERVIEW_STATUS_LABEL,
  INTERVIEW_STATUS_TAG,
  INTERVIEW_TYPE_LABEL,
  formatScheduled,
} from './interview-utils'
import { ClipboardIcon, GenerateIcon, ReportIcon } from '../candidates/detail/question-icons'

function ClockIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

function CancelIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M15 9l-6 6M9 9l6 6" />
    </svg>
  )
}

interface Props {
  interviews: InterviewDTO[]
  isLoading: boolean
  isManager: boolean
  onOpen: (i: InterviewDTO) => void
  onEdit: (i: InterviewDTO) => void
  onReschedule: (i: InterviewDTO) => void
  onCancel: (i: InterviewDTO) => void
  onFeedback?: (i: InterviewDTO) => void
  onGenerate?: (i: InterviewDTO) => void
  onReport?: (i: InterviewDTO) => void
  onRecordResponses?: (i: InterviewDTO) => void
  onContextMenu?: (x: number, y: number, i: InterviewDTO) => void
}

const TH =
  'sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap'

export function InterviewTable({
  interviews,
  isLoading,
  isManager,
  onOpen,
  onEdit,
  onReschedule,
  onCancel,
  onFeedback,
  onGenerate,
  onReport,
  onRecordResponses,
  onContextMenu,
}: Props) {
  return (
    <div className="bg-white border border-border rounded-xl overflow-hidden">
      <div className="overflow-auto max-h-[calc(100dvh-21rem)]">
        <table className="w-full min-w-200">
          <thead>
            <tr className="bg-surface border-b border-border text-left">
              <th className={TH}>Candidate</th>
              <th className={TH}>Interviewer</th>
              <th className={TH}>Type</th>
              <th className={TH}>Scheduled</th>
              <th className={TH}>Duration</th>
              <th className={TH}>Status</th>
              <th className={`${TH} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={7} className="py-12 px-5 text-center text-muted text-sm">
                  Loading…
                </td>
              </tr>
            ) : interviews.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-16 px-5 text-center">
                  <p className="text-sm text-ink font-medium">No interviews found</p>
                  <p className="text-xs text-muted mt-1">
                    {isManager
                      ? 'Schedule an interview to get started.'
                      : 'Nothing assigned to you yet.'}
                  </p>
                </td>
              </tr>
            ) : (
              interviews.map((i) => {
                const active = i.status === 'SCHEDULED' || i.status === 'RESCHEDULED'
                const canReport = active || i.status === 'COMPLETED'
                return (
                  <tr
                    key={i.id}
                    onClick={() => onOpen(i)}
                    onContextMenu={(e) => {
                      if (!onContextMenu) return
                      e.preventDefault()
                      onContextMenu(e.clientX, e.clientY, i)
                    }}
                    className="border-b border-border last:border-b-0 hover:bg-warm/40 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3">
                      <div className="min-w-0 max-w-56 text-sm font-semibold text-ink truncate">
                        {i.candidateName}
                      </div>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-sm text-muted">
                      {i.interviewerName ?? '—'}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-sm text-ink">
                      {INTERVIEW_TYPE_LABEL[i.type]}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-sm text-muted">
                      {formatScheduled(i.scheduledAt)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-sm text-muted tabular-nums">
                      {i.durationMinutes} min
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${INTERVIEW_STATUS_TAG[i.status]}`}
                      >
                        {INTERVIEW_STATUS_LABEL[i.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        {onGenerate && active && (
                          <button
                            data-manage="hiring"
                            type="button"
                            title="Generate questions"
                            aria-label="Generate questions"
                            onClick={(e) => {
                              e.stopPropagation()
                              onGenerate(i)
                            }}
                            className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
                          >
                            <GenerateIcon size={14} />
                          </button>
                        )}
                        {onRecordResponses && active && (
                          <button
                            data-manage="hiring"
                            type="button"
                            title="Record responses"
                            aria-label="Record responses"
                            onClick={(e) => {
                              e.stopPropagation()
                              onRecordResponses(i)
                            }}
                            className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
                          >
                            <ClipboardIcon size={14} />
                          </button>
                        )}
                        {onReport && canReport && (
                          <button
                            type="button"
                            title="View report"
                            aria-label="View report"
                            onClick={(e) => {
                              e.stopPropagation()
                              onReport(i)
                            }}
                            className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
                          >
                            <ReportIcon size={14} />
                          </button>
                        )}
                        <button
                          data-manage="hiring"
                          type="button"
                          title={isManager ? 'Edit interview' : 'Submit feedback'}
                          aria-label={isManager ? 'Edit interview' : 'Submit feedback'}
                          onClick={(e) => {
                            e.stopPropagation()
                            if (isManager || !onFeedback) onEdit(i)
                            else onFeedback(i)
                          }}
                          className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        {isManager && active && (
                          <button
                            data-manage="hiring"
                            type="button"
                            title="Reschedule"
                            aria-label="Reschedule interview"
                            onClick={(e) => {
                              e.stopPropagation()
                              onReschedule(i)
                            }}
                            className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
                          >
                            <ClockIcon />
                          </button>
                        )}
                        {active && (
                          <button
                            type="button"
                            title="Cancel"
                            aria-label="Cancel interview"
                            onClick={(e) => {
                              e.stopPropagation()
                              onCancel(i)
                            }}
                            className="text-muted hover:text-red-600 hover:bg-red-50 rounded p-1.5 transition-colors cursor-pointer"
                          >
                            <CancelIcon />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
