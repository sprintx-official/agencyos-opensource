import { useState } from 'react'
import { Modal } from '@/shared/components/modal'
import type { LostReason } from '@agencyos/types'

const REASON_OPTIONS: { value: LostReason; label: string }[] = [
  { value: 'NO_REPLY', label: 'No Reply' },
  { value: 'LOW_BUDGET', label: 'Low Budget' },
  { value: 'OUT_OF_SCOPE', label: 'Out of Scope' },
  { value: 'WENT_ELSEWHERE', label: 'Went Elsewhere' },
  { value: 'SCAM', label: 'Scam' },
  { value: 'OTHER', label: 'Other' },
]

const labelCls = 'block text-[11px] font-medium text-muted mb-1.5 uppercase tracking-wider'
const inputCls =
  'w-full px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink placeholder-muted bg-surface outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all'

interface LostReasonDialogProps {
  opportunityTitle: string
  mode?: 'lost' | 'skipped'
  initialReason?: LostReason | null
  initialNote?: string | null
  isSubmitting?: boolean
  onConfirm: (data: { lostReason: LostReason; lostNote: string | null }) => void
  onCancel: () => void
}

export function LostReasonDialog({
  opportunityTitle,
  mode = 'lost',
  initialReason,
  initialNote,
  isSubmitting,
  onConfirm,
  onCancel,
}: LostReasonDialogProps) {
  const [reason, setReason] = useState<LostReason | ''>(initialReason ?? '')
  const [note, setNote] = useState(initialNote ?? '')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!reason) {
      setError(`Pick a reason before marking as ${mode}`)
      return
    }
    onConfirm({ lostReason: reason, lostNote: note.trim() ? note.trim() : null })
  }

  return (
    <Modal open={true} onClose={onCancel}>
      <div className="relative bg-white border border-border rounded-xl shadow-xl w-full max-w-md mx-4 sm:mx-0 modal-panel">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div>
            <h2
              className="text-lg text-ink leading-tight"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {mode === 'skipped' ? 'Skip Opportunity' : 'Mark as Lost'}
            </h2>
            <p className="text-xs text-muted mt-0.5 truncate max-w-[340px]">{opportunityTitle}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 text-muted hover:text-ink hover:bg-warm rounded-md transition-colors"
            aria-label="Cancel"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className={labelCls}>
              {mode === 'skipped' ? 'Skip Reason' : 'Lost Reason'}{' '}
              <span className="text-red-500 normal-case">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {REASON_OPTIONS.map((o) => {
                const selected = reason === o.value
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => {
                      setReason(o.value)
                      setError(null)
                    }}
                    aria-pressed={selected}
                    className={
                      'px-3.5 py-2 text-sm rounded-lg border transition-all ' +
                      (selected
                        ? 'border-ink bg-ink text-white font-medium'
                        : 'border-border bg-surface text-ink hover:bg-warm')
                    }
                  >
                    {o.label}
                  </button>
                )
              })}
            </div>
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
          </div>

          <div>
            <label className={labelCls}>
              Note{' '}
              <span className="normal-case tracking-normal font-normal text-muted/50">
                (optional)
              </span>
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === 'skipped'
                  ? 'Why are we skipping this? This will be visible in sales reporting.'
                  : 'Anything specific worth remembering — e.g., budget cap, competitor name…'
              }
              rows={3}
              className={inputCls + ' resize-none'}
            />
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-sm text-muted hover:text-ink border border-border rounded-lg hover:bg-warm transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? 'Saving…' : mode === 'skipped' ? 'Skip Opportunity' : 'Mark as Lost'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
