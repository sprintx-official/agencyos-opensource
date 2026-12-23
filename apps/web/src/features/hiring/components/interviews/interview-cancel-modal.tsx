import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { labelClass } from '@/shared/lib/constants'
import { useCancelInterview } from '../../api'
import type { InterviewDTO } from '../../types'
import { INTERVIEW_TYPE_LABEL, formatScheduled } from './interview-utils'

interface Props {
  interview: InterviewDTO
  onClose: () => void
}

export function InterviewCancelModal({ interview, onClose }: Props) {
  const cancel = useCancelInterview()
  const [reason, setReason] = useState('')

  async function submit() {
    try {
      await cancel.mutateAsync({ id: interview.id, reason: reason.trim() || null })
      toast.success('Interview cancelled')
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to cancel interview'))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Cancel interview"
      className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4"
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="px-6 pt-5">
          <h2 className="text-lg font-semibold text-ink">Cancel Interview</h2>
          <p className="text-sm text-muted mt-0.5">
            Are you sure you want to cancel this interview? This action cannot be undone.
          </p>
        </header>

        <div className="px-6 py-5 space-y-4">
          <div className="rounded-lg border border-border bg-surface p-4 text-sm space-y-1">
            <p className="text-muted">
              <span className="font-medium text-ink">Candidate:</span> {interview.candidateName}
            </p>
            <p className="text-muted">
              <span className="font-medium text-ink">Scheduled:</span>{' '}
              {formatScheduled(interview.scheduledAt)}
            </p>
            <p className="text-muted">
              <span className="font-medium text-ink">Type:</span>{' '}
              {INTERVIEW_TYPE_LABEL[interview.type]}
            </p>
          </div>

          <div>
            <label className={labelClass}>Cancellation Reason (Optional)</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Please provide a reason for cancellation…"
              className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink placeholder-muted bg-surface outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all"
            />
            <p className="text-xs text-muted mt-1">{reason.length}/500 characters</p>
          </div>
        </div>

        <footer className="flex items-center gap-2 border-t border-border px-6 py-4">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-border px-4 h-9 text-sm font-medium text-ink hover:bg-warm cursor-pointer"
          >
            Keep Interview
          </button>
          <button
            onClick={submit}
            disabled={cancel.isPending}
            className="flex-1 rounded-lg bg-red-500 text-white px-4 h-9 text-sm font-medium hover:bg-red-600 disabled:opacity-50 cursor-pointer"
          >
            {cancel.isPending ? 'Cancelling…' : 'Cancel Interview'}
          </button>
        </footer>
      </div>
    </Modal>
  )
}
