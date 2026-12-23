import { useState } from 'react'
import { useCandidateQuestionHistory } from '../../../api'
import type { InterviewReportDTO } from '../../../types'
import {
  INTERVIEW_RESPONSE_RATING_LABEL,
  INTERVIEW_RESPONSE_RATING_TAG_COLORS,
  INTERVIEW_STATUS_LABEL,
  INTERVIEW_STATUS_TAG,
  INTERVIEW_TYPE_LABEL,
  formatScheduled,
  scoreBadgeClass,
  scoreText,
} from '../../interviews/interview-utils'
import { AwardIcon, ChevronIcon, ReportIcon } from './question-icons'

interface Props {
  candidateId: string
  enabled: boolean
}

export function QuestionHistoryWidget({ candidateId, enabled }: Props) {
  const { data, isLoading } = useCandidateQuestionHistory(candidateId, enabled)

  if (isLoading) return <div className="py-8 text-center text-sm text-muted">Loading…</div>
  if (!data || data.interviewReports.length === 0) {
    return <div className="py-10 text-center text-sm text-muted">No question history yet</div>
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <span className="text-accent">
            <ReportIcon size={18} />
          </span>
          Question History
        </h3>
        <span className="text-xs text-muted">
          {data.totalInterviews} interview{data.totalInterviews === 1 ? '' : 's'} ·{' '}
          {data.totalQuestionsAsked} question{data.totalQuestionsAsked === 1 ? '' : 's'} asked
        </span>
      </div>
      {data.interviewReports.map((report) => (
        <HistoryCard key={report.interview.id} report={report} />
      ))}
    </div>
  )
}

function HistoryCard({ report }: { report: InterviewReportDTO }) {
  const [open, setOpen] = useState(false)
  const { interview } = report

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-warm cursor-pointer"
      >
        <span className="text-accent">
          <AwardIcon />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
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
          <span className="text-xs text-muted">{formatScheduled(interview.scheduledAt)}</span>
          {!open && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-tag-green-text">✓ {report.correctCount}</span>
              <span className="text-tag-amber-text">◐ {report.partialCount}</span>
              <span className="text-tag-red-text">✗ {report.wrongCount}</span>
              <span className="text-muted">Total: {report.totalQuestions}</span>
            </div>
          )}
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold ${scoreBadgeClass(report.scorePercentage)}`}
        >
          {scoreText(report.scorePercentage)}
        </span>
        <span className="text-muted">
          <ChevronIcon open={open} />
        </span>
      </button>

      {open && (
        <div className="border-t border-border bg-surface p-3">
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MiniStat label="Correct" value={report.correctCount} color="text-tag-green-text" />
            <MiniStat label="Partial" value={report.partialCount} color="text-tag-amber-text" />
            <MiniStat label="Wrong" value={report.wrongCount} color="text-tag-red-text" />
            <MiniStat label="Points" value={report.totalPoints} color="text-ink" />
          </div>
          <ol className="space-y-2">
            {report.responses.map((r, i) => (
              <li key={r.id} className="rounded-lg border border-border bg-white p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-ink">
                    {i + 1}. {r.questionText}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${INTERVIEW_RESPONSE_RATING_TAG_COLORS[r.rating]}`}
                  >
                    {INTERVIEW_RESPONSE_RATING_LABEL[r.rating]}
                  </span>
                </div>
                {r.answer && (
                  <p className="mt-1 rounded border border-border bg-surface p-2 text-xs text-muted">
                    <span className="font-medium text-ink">Answer:</span> {r.answer}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}

function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded border border-border bg-white px-3 py-2 text-sm">
      <span className="text-muted">{label}: </span>
      <span className={`font-semibold tabular-nums ${color}`}>{value}</span>
    </div>
  )
}
