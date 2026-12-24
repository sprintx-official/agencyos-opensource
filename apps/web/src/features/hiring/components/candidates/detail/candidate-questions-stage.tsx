import { useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useInterviewResponses, useUpdateResponse } from '../../../api'
import type { InterviewDTO, InterviewResponseDTO, InterviewResponseRating } from '../../../types'
import {
  INTERVIEW_RESPONSE_RATING_LABEL,
  INTERVIEW_TYPE_LABEL,
} from '../../interviews/interview-utils'
import { GenerateQuestionsModal } from './generate-questions-modal'
import { InterviewReportModal } from './interview-report-modal'
import { CheckIcon, GenerateIcon, MinusIcon, ReportIcon, XIcon } from './question-icons'

interface Props {
  interview: InterviewDTO
}

function RatingIcon({ rating }: { rating: InterviewResponseRating }) {
  if (rating === 'CORRECT') return <CheckIcon />
  if (rating === 'PARTIAL_CORRECT') return <MinusIcon />
  return <XIcon />
}

const RATING_ACTIVE: Record<InterviewResponseRating, string> = {
  CORRECT: 'bg-tag-green border-tag-green-text/40 text-tag-green-text',
  PARTIAL_CORRECT: 'bg-tag-amber border-tag-amber-text/40 text-tag-amber-text',
  WRONG: 'bg-tag-red border-tag-red-text/40 text-tag-red-text',
}

const RATINGS: InterviewResponseRating[] = ['CORRECT', 'PARTIAL_CORRECT', 'WRONG']

const OUTLINE_BTN =
  'inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 h-8 text-xs font-medium text-ink hover:bg-warm cursor-pointer'

export function CandidateQuestionsStage({ interview }: Props) {
  const { data, isLoading } = useInterviewResponses(interview.id)
  const [generateOpen, setGenerateOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  const responses = data ?? []
  const hasExisting = responses.length > 0

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-2">
        {hasExisting && (
          <button type="button" onClick={() => setReportOpen(true)} className={OUTLINE_BTN}>
            <ReportIcon size={14} /> View Report
          </button>
        )}
        <button
          data-manage="hiring"
          type="button"
          onClick={() => setGenerateOpen(true)}
          className={OUTLINE_BTN}
        >
          <GenerateIcon size={14} /> {hasExisting ? 'Regenerate' : 'Generate Questions'}
        </button>
      </div>

      {hasExisting && (
        <div className="rounded-lg border border-tag-green-text/20 bg-tag-green px-3 py-2 text-xs text-tag-green-text">
          Responses have been submitted. You can still edit individual responses if needed.
        </div>
      )}

      {isLoading ? (
        <div className="py-8 text-center text-sm text-muted">Loading…</div>
      ) : !hasExisting ? (
        <div className="py-10 text-center text-sm text-muted">
          No questions available for {INTERVIEW_TYPE_LABEL[interview.type]}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-150 text-left">
            <thead>
              <tr className="border-b border-border bg-surface">
                <th className={`${TH} w-10`}>#</th>
                <th className={`${TH} min-w-50`}>Question</th>
                <th className={`${TH} min-w-40`}>Ideal Answer</th>
                <th className={`${TH} w-36`}>Rating</th>
              </tr>
            </thead>
            <tbody>
              {responses.map((r, i) => (
                <ResponseRow key={r.id} interviewId={interview.id} response={r} index={i} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {generateOpen && (
        <GenerateQuestionsModal
          interviewId={interview.id}
          interviewType={interview.type}
          hasExisting={hasExisting}
          onClose={() => setGenerateOpen(false)}
        />
      )}
      {reportOpen && (
        <InterviewReportModal interviewId={interview.id} onClose={() => setReportOpen(false)} />
      )}
    </div>
  )
}

const TH =
  'px-3 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap'

function ResponseRow({
  interviewId,
  response,
  index,
}: {
  interviewId: string
  response: InterviewResponseDTO
  index: number
}) {
  const update = useUpdateResponse()

  async function setRating(rating: InterviewResponseRating) {
    if (rating === response.rating) return
    try {
      await update.mutateAsync({ interviewId, responseId: response.id, body: { rating } })
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save rating'))
    }
  }

  return (
    <tr className="border-b border-border last:border-b-0 align-top">
      <td className="px-3 py-3 text-sm text-muted tabular-nums">{index + 1}</td>
      <td className="px-3 py-3 text-sm font-medium text-ink">{response.questionText}</td>
      <td className="px-3 py-3 text-sm text-muted">{response.idealAnswer || '-'}</td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-1.5">
          {RATINGS.map((rating) => {
            const active = response.rating === rating
            return (
              <button
                key={rating}
                type="button"
                onClick={() => setRating(rating)}
                aria-label={INTERVIEW_RESPONSE_RATING_LABEL[rating]}
                title={INTERVIEW_RESPONSE_RATING_LABEL[rating]}
                className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                  active
                    ? RATING_ACTIVE[rating]
                    : 'border-border text-muted hover:bg-warm hover:text-ink'
                }`}
              >
                <RatingIcon rating={rating} />
              </button>
            )
          })}
        </div>
      </td>
    </tr>
  )
}
