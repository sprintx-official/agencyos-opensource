import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { useUpdateInterview } from '../../api'
import type { InterviewDTO, InterviewStatus } from '../../types'
import { SelectMenu } from '@/shared/components/select-menu'

interface Props {
  interview: InterviewDTO
  onClose: () => void
}

const STATUS_OPTIONS: { value: InterviewStatus; label: string }[] = [
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export function InterviewFeedbackModal({ interview, onClose }: Props) {
  const update = useUpdateInterview()
  const [feedback, setFeedback] = useState(interview.feedback ?? '')
  const [rating, setRating] = useState(interview.rating != null ? String(interview.rating) : '')
  const [status, setStatus] = useState<InterviewStatus>(
    interview.status === 'SCHEDULED' || interview.status === 'RESCHEDULED'
      ? 'COMPLETED'
      : interview.status,
  )

  async function submit() {
    try {
      await update.mutateAsync({
        id: interview.id,
        body: { feedback: feedback.trim() || null, rating: rating ? Number(rating) : null, status },
      })
      toast.success('Feedback submitted')
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to submit feedback'))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Submit interview feedback"
      className="fixed inset-0 flex justify-end bg-ink/20"
    >
      <aside className="fixed inset-y-0 right-0 w-full sm:w-xl max-w-full z-60 bg-white border-l border-border shadow-xl flex flex-col overflow-hidden animate-slide-in-right">
        <header className="shrink-0 flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold text-ink">Submit Interview Feedback</h2>
          <button
            onClick={onClose}
            className="text-muted hover:text-ink cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label className={labelClass}>Feedback</label>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={5}
              placeholder="Post-interview feedback…"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Rating (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <SelectMenu
                value={status}
                options={STATUS_OPTIONS}
                onChange={setStatus}
                className="w-full"
              />
            </div>
          </div>
        </div>

        <footer className="shrink-0 flex items-center justify-end gap-2 border-t border-border px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 h-9 text-sm font-medium text-ink hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={update.isPending}
            className="rounded-lg bg-accent text-white px-4 h-9 text-sm font-medium hover:bg-accent/90 disabled:opacity-50 cursor-pointer"
          >
            {update.isPending ? 'Saving…' : 'Update Interview'}
          </button>
        </footer>
      </aside>
    </Modal>
  )
}
