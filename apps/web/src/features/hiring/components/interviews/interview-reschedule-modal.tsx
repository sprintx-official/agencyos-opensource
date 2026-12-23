import { Modal } from '@/shared/components/modal'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { useRescheduleInterview } from '../../api'
import type { InterviewDTO } from '../../types'
import { formatScheduled } from './interview-utils'

interface Props {
  interview: InterviewDTO
  onClose: () => void
}

const todayISO = () => new Date().toISOString().slice(0, 10)

export function InterviewRescheduleModal({ interview, onClose }: Props) {
  const reschedule = useRescheduleInterview()
  const [date, setDate] = useState(interview.scheduledDate)
  const [time, setTime] = useState(interview.scheduledTime)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  async function submit() {
    if (!date || !time) {
      setError('Date and time are required')
      return
    }
    try {
      await reschedule.mutateAsync({
        id: interview.id,
        body: { scheduledDate: date, scheduledTime: time, reason: reason.trim() || null },
      })
      toast.success('Interview rescheduled')
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to reschedule interview'))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Reschedule interview"
      className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4"
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="px-6 pt-5">
          <h2 className="text-lg font-semibold text-ink">Reschedule Interview</h2>
          <p className="text-sm text-muted mt-0.5">Update the date and time for this interview.</p>
        </header>

        <div className="px-6 py-5 space-y-4">
          <div className="rounded-lg border border-border bg-surface p-4 text-sm">
            <p className="text-muted">
              <span className="font-medium text-ink">Candidate:</span> {interview.candidateName}
            </p>
            <p className="text-muted mt-1">
              <span className="font-medium text-ink">Current Schedule:</span>{' '}
              {formatScheduled(interview.scheduledAt)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>
                New Date <span className="text-muted">*</span>
              </label>
              <DateInput
                type="date"
                min={todayISO()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>
                New Time <span className="text-muted">*</span> (HH:MM)
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Reschedule Reason (Optional)</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Please provide a reason for rescheduling…"
              className={inputClass}
            />
            <p className="text-xs text-muted mt-1">{reason.length}/500 characters</p>
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>

        <footer className="flex items-center gap-2 border-t border-border px-6 py-4">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-border px-4 h-9 text-sm font-medium text-ink hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={reschedule.isPending}
            className="flex-1 rounded-lg bg-accent text-white px-4 h-9 text-sm font-medium hover:bg-accent/90 disabled:opacity-50 cursor-pointer"
          >
            {reschedule.isPending ? 'Saving…' : 'Reschedule Interview'}
          </button>
        </footer>
      </div>
    </Modal>
  )
}
