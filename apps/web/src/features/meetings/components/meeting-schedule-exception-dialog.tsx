import type { FormEvent } from 'react'
import { Modal } from '@/shared/components/modal'
import { inputClass, labelClass } from '@/shared/lib/constants'
import type { MeetingScheduleInfo } from '../types'

export type ExceptionDraft =
  | { kind: 'global'; date: string }
  | { kind: 'schedule'; date: string; schedule: MeetingScheduleInfo }

interface Props {
  draft: ExceptionDraft | null
  reason: string
  pending: boolean
  onClose: () => void
  onReasonChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export function MeetingScheduleExceptionDialog({
  draft,
  reason,
  pending,
  onClose,
  onReasonChange,
  onSubmit,
}: Props) {
  return (
    <Modal open={!!draft} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-md modal-panel mx-4 sm:mx-0">
        <div className="px-6 pt-6 pb-4 border-b border-border">
          <h2
            className="text-2xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            No-Meeting Day
          </h2>
          {draft && (
            <p className="text-xs text-muted mt-1">
              {draft.date}
              {draft.kind === 'schedule'
                ? ` - ${draft.schedule.sessionLabel || draft.schedule.title}`
                : ' - All schedules'}
            </p>
          )}
        </div>

        <form onSubmit={onSubmit} className="px-6 py-5 space-y-4">
          <div>
            <label className={labelClass}>Reason</label>
            <input
              type="text"
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              className={inputClass}
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-border text-sm text-muted hover:text-ink hover:bg-warm transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending || !reason.trim()}
              className="px-4 py-2 rounded-lg bg-ink text-surface text-sm font-medium hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
