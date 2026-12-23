import { Modal } from '@/shared/components/modal'

import { useInterviewReport } from '../../../api'
import type { InterviewDTO, InterviewReportDTO, InterviewResponseDTO } from '../../../types'
import {
  INTERVIEW_RESPONSE_RATING_LABEL,
  INTERVIEW_RESPONSE_RATING_TAG_COLORS,
  INTERVIEW_STATUS_LABEL,
  INTERVIEW_STATUS_TAG,
  INTERVIEW_TYPE_LABEL,
  formatScheduled,
  scoreBadgeClass,
  scoreBarClass,
  scoreText,
} from '../../interviews/interview-utils'
import { CalendarIcon, MailIcon, PhoneIcon, ReportIcon, UserIcon } from './question-icons'

interface Props {
  interviewId: string
  onClose: () => void
}

export function InterviewReportModal({ interviewId, onClose }: Props) {
  const { data: report, isLoading, isError } = useInterviewReport(interviewId)

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Interview report"
      className="fixed inset-0 z-60 flex items-stretch justify-center bg-black/40 sm:items-center sm:p-6"
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[88vh] sm:w-[92vw] sm:max-w-180 sm:rounded-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-6 py-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <span className="text-accent">
              <ReportIcon size={20} />
            </span>
            Interview Report
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-xl leading-none text-muted hover:text-ink cursor-pointer"
          >
            ×
          </button>
        </header>

        {isLoading ? (
          <div className="py-12 text-center text-sm text-muted">Loading…</div>
        ) : isError || !report ? (
          <div className="py-12 text-center text-sm text-muted">Failed to load report.</div>
        ) : (
          <div className="flex-1 overflow-auto px-6 py-5 space-y-5">
            <InterviewDetailsCard interview={report.interview} />
            <PerformanceScoreCard report={report} />
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-ink">
                Questions &amp; Responses ({report.responses.length})
              </h3>
              {report.responses.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted">No questions recorded.</p>
              ) : (
                report.responses.map((r, i) => <ResponseCard key={r.id} response={r} index={i} />)
              )}
            </section>
          </div>
        )}

        {report && (
          <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-6 py-4">
            <button
              onClick={() => window.print()}
              className="rounded-lg border border-border bg-white px-4 h-9 text-sm font-medium text-ink hover:bg-warm cursor-pointer"
            >
              Print Report
            </button>
            <button
              onClick={onClose}
              className="rounded-lg bg-accent text-white px-4 h-9 text-sm font-medium hover:bg-accent/90 cursor-pointer"
            >
              Close
            </button>
          </footer>
        )}
      </div>
    </Modal>
  )
}

function InterviewDetailsCard({ interview }: { interview: InterviewDTO }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <h3 className="mb-4 text-sm font-semibold text-ink">Interview Details</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field icon={<UserIcon />} label="Candidate">
          <p className="font-medium text-ink">{interview.candidateName}</p>
          {interview.candidateEmail && (
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <MailIcon size={12} /> {interview.candidateEmail}
            </p>
          )}
          {interview.candidatePhone && (
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <PhoneIcon size={12} /> {interview.candidatePhone}
            </p>
          )}
        </Field>
        <Field icon={<UserIcon />} label="Interviewer">
          <p className="font-medium text-ink">{interview.interviewerName ?? 'Unassigned'}</p>
          {interview.interviewerEmail && (
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <MailIcon size={12} /> {interview.interviewerEmail}
            </p>
          )}
        </Field>
        <Field icon={<CalendarIcon />} label="Interview Date & Time">
          <p className="text-ink">{formatScheduled(interview.scheduledAt)}</p>
        </Field>
        <Field icon={<ReportIcon />} label="Type & Status">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-full bg-tag-purple px-2 py-0.5 text-[11px] font-medium text-tag-purple-text">
              {INTERVIEW_TYPE_LABEL[interview.type]}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${INTERVIEW_STATUS_TAG[interview.status]}`}
            >
              {INTERVIEW_STATUS_LABEL[interview.status]}
            </span>
          </div>
        </Field>
      </div>
    </div>
  )
}

function Field({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className="mt-0.5 text-muted">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        {children}
      </div>
    </div>
  )
}

function PerformanceScoreCard({ report }: { report: InterviewReportDTO }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">Performance Score</h3>
        <span
          className={`rounded-full px-3 py-1 text-lg font-bold ${scoreBadgeClass(report.scorePercentage)}`}
        >
          {scoreText(report.scorePercentage)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Total" value={report.totalQuestions} />
        <Stat label="Correct" value={report.correctCount} />
        <Stat label="Partial" value={report.partialCount} />
        <Stat label="Wrong" value={report.wrongCount} />
        <Stat label="Points" value={report.totalPoints} />
      </div>
      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-warm">
        <div
          className={`h-full rounded-full transition-all ${scoreBarClass(report.scorePercentage)}`}
          style={{ width: `${report.scorePercentage}%` }}
        />
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-white px-3 py-2 text-center">
      <div className="text-lg font-semibold text-ink tabular-nums">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  )
}

function ResponseCard({ response, index }: { response: InterviewResponseDTO; index: number }) {
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tag-blue text-xs font-semibold text-tag-blue-text">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-ink">{response.questionText}</p>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${INTERVIEW_RESPONSE_RATING_TAG_COLORS[response.rating]}`}
            >
              {INTERVIEW_RESPONSE_RATING_LABEL[response.rating]}
            </span>
          </div>
          <div className="mt-2 rounded-lg border border-border bg-surface p-3">
            <p className="text-xs font-medium text-ink">Candidate's Answer:</p>
            <p className="mt-1 text-sm text-muted whitespace-pre-wrap">
              {response.answer ? (
                response.answer
              ) : (
                <span className="italic">No answer recorded</span>
              )}
            </p>
          </div>
          {response.interviewerNotes && (
            <div className="mt-2 rounded-lg border border-tag-amber-text/20 bg-tag-amber p-3">
              <p className="text-xs font-medium text-tag-amber-text">Interviewer Notes:</p>
              <p className="mt-1 text-sm text-tag-amber-text whitespace-pre-wrap">
                {response.interviewerNotes}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
