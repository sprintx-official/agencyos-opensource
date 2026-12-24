import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { useInterviewResponses, useUpdateResponse } from '../../api'
import type { InterviewDTO, InterviewResponseDTO, InterviewResponseRating } from '../../types'
import { SelectMenu } from '@/shared/components/select-menu'
import {
  INTERVIEW_RESPONSE_RATING_LABEL,
  INTERVIEW_RESPONSE_RATING_OPTIONS,
  INTERVIEW_RESPONSE_RATING_TAG_COLORS,
} from './interview-utils'

interface Props {
  interview: InterviewDTO
  onClose: () => void
}

export function InterviewResponsesDrawer({ interview, onClose }: Props) {
  const { data, isLoading } = useInterviewResponses(interview.id)
  const responses = data ?? []

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Interview responses"
      className="fixed inset-0 flex justify-end bg-ink/20"
    >
      <aside className="fixed inset-y-0 right-0 w-full sm:w-3xl max-w-full z-60 bg-white border-l border-border shadow-xl flex flex-col overflow-hidden animate-slide-in-right">
        <header className="shrink-0 flex items-center justify-between border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-ink">Interview Responses</h2>
            <p className="truncate text-sm text-muted">{interview.candidateName}</p>
          </div>
          <button
            onClick={onClose}
            className="text-muted hover:text-ink cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
          {isLoading ? (
            <div className="py-10 text-center text-sm text-muted">Loading…</div>
          ) : responses.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted">
              No questions generated for this interview yet.
            </div>
          ) : (
            <>
              <div className="rounded-lg border border-tag-green-text/20 bg-tag-green px-3 py-2.5 text-xs text-tag-green-text">
                Responses have been submitted. You can still edit individual responses if needed.
              </div>
              {responses.map((r, i) => (
                <ResponseEditor key={r.id} interviewId={interview.id} response={r} index={i} />
              ))}
            </>
          )}
        </div>
      </aside>
    </Modal>
  )
}

function ResponseEditor({
  interviewId,
  response,
  index,
}: {
  interviewId: string
  response: InterviewResponseDTO
  index: number
}) {
  const update = useUpdateResponse()
  const [editing, setEditing] = useState(false)
  const [answer, setAnswer] = useState(response.answer ?? '')
  const [rating, setRating] = useState<InterviewResponseRating>(response.rating)
  const [notes, setNotes] = useState(response.interviewerNotes ?? '')

  function startEdit() {
    setAnswer(response.answer ?? '')
    setRating(response.rating)
    setNotes(response.interviewerNotes ?? '')
    setEditing(true)
  }

  async function save() {
    try {
      await update.mutateAsync({
        interviewId,
        responseId: response.id,
        body: { answer: answer.trim() || null, rating, interviewerNotes: notes.trim() || null },
      })
      toast.success('Response saved')
      setEditing(false)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save response'))
    }
  }

  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tag-blue text-xs font-semibold text-tag-blue-text">
          {index + 1}
        </span>
        <p className="text-sm font-medium text-ink">{response.questionText}</p>
      </div>

      {editing ? (
        <div className="mt-3 space-y-3">
          <div>
            <label className={labelClass}>Answer</label>
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Record the candidate's answer…"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Rating</label>
              <SelectMenu
                value={rating}
                options={INTERVIEW_RESPONSE_RATING_OPTIONS}
                onChange={setRating}
                className="w-full"
                ariaLabel="Rating"
              />
            </div>
            <div>
              <label className={labelClass}>Interviewer Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                maxLength={1000}
                placeholder="Optional notes…"
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => setEditing(false)}
              className="rounded-lg border border-border px-3 h-8 text-xs font-medium text-ink hover:bg-warm cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={save}
              disabled={update.isPending}
              className="rounded-lg bg-accent text-white px-3 h-8 text-xs font-medium hover:bg-accent/90 disabled:opacity-50 cursor-pointer"
            >
              {update.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div>
            <p className={labelClass}>Answer</p>
            <div className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-muted">
              {response.answer ? (
                response.answer
              ) : (
                <span className="italic">No answer recorded</span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className={labelClass}>Rating</p>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${INTERVIEW_RESPONSE_RATING_TAG_COLORS[response.rating]}`}
              >
                {INTERVIEW_RESPONSE_RATING_LABEL[response.rating]}
              </span>
            </div>
            <div className="min-w-0">
              <p className={labelClass}>Interviewer Notes</p>
              <p className="text-sm text-muted">{response.interviewerNotes || 'No notes'}</p>
            </div>
            <button
              data-manage="hiring"
              onClick={startEdit}
              className="rounded-lg border border-border px-3 h-8 text-xs font-medium text-ink hover:bg-warm cursor-pointer"
            >
              Edit
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
