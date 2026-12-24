import { useMemo, useState } from 'react'
import { useInterviews } from '../../../api'
import type { InterviewDTO } from '../../../types'
import { InterviewFormModal } from '../../interviews/interview-form-modal'
import { InterviewRescheduleModal } from '../../interviews/interview-reschedule-modal'
import { InterviewCancelModal } from '../../interviews/interview-cancel-modal'
import { InterviewFeedbackModal } from '../../interviews/interview-feedback-modal'
import { InterviewCard } from './interview-card'

interface Props {
  candidateId: string
  isManager: boolean
}

type FormState = { mode: 'create' | 'edit'; interview: InterviewDTO | null }

function CalendarIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  )
}

export function CandidateInterviewsTab({ candidateId, isManager }: Props) {
  const [form, setForm] = useState<FormState | null>(null)
  const [reschedule, setReschedule] = useState<InterviewDTO | null>(null)
  const [cancel, setCancel] = useState<InterviewDTO | null>(null)
  const [feedback, setFeedback] = useState<InterviewDTO | null>(null)

  const { data, isLoading } = useInterviews({ candidateId })
  const interviews = useMemo(() => data ?? [], [data])

  return (
    <div className="flex flex-col gap-4 min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-ink flex items-center gap-2">
          <span className="text-accent">
            <CalendarIcon />
          </span>
          Interviews
        </h2>
        {isManager && (
          <button
            data-manage="hiring"
            type="button"
            onClick={() => setForm({ mode: 'create', interview: null })}
            className="inline-flex items-center gap-1.5 bg-accent text-white hover:bg-accent/90 rounded-lg h-9 px-3 text-sm font-medium cursor-pointer shrink-0"
          >
            <span className="text-base leading-none">+</span> Schedule Interview
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-sm text-muted">Loading…</div>
      ) : interviews.length === 0 ? (
        <div className="text-center py-10 text-muted">
          <div className="flex justify-center mb-2 text-muted/50">
            <CalendarIcon size={32} />
          </div>
          <p className="text-sm">No interviews scheduled</p>
          {isManager && (
            <button
              data-manage="hiring"
              type="button"
              onClick={() => setForm({ mode: 'create', interview: null })}
              className="mt-4 inline-flex items-center border border-border text-ink hover:bg-warm rounded-lg h-9 px-4 text-sm font-medium cursor-pointer"
            >
              Schedule First Interview
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {interviews.map((i) => (
            <InterviewCard
              key={i.id}
              interview={i}
              isManager={isManager}
              onEdit={(iv) =>
                isManager ? setForm({ mode: 'edit', interview: iv }) : setFeedback(iv)
              }
              onReschedule={(iv) => setReschedule(iv)}
              onCancel={(iv) => setCancel(iv)}
            />
          ))}
        </div>
      )}

      {form && (
        <InterviewFormModal
          mode={form.mode}
          interview={form.interview}
          presetCandidateId={candidateId}
          isManager={isManager}
          onClose={() => setForm(null)}
        />
      )}
      {reschedule && (
        <InterviewRescheduleModal interview={reschedule} onClose={() => setReschedule(null)} />
      )}
      {cancel && <InterviewCancelModal interview={cancel} onClose={() => setCancel(null)} />}
      {feedback && (
        <InterviewFeedbackModal interview={feedback} onClose={() => setFeedback(null)} />
      )}
    </div>
  )
}
