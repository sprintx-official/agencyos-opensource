import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useManagerRejectLeave, useRejectLeave } from '../api'

interface Props {
  requestId: string | null
  onClose: () => void
  mode?: 'final' | 'manager'
}

export function RejectModal({ requestId, onClose, mode = 'final' }: Props) {
  const [note, setNote] = useState('')
  const reject = useRejectLeave()
  const managerReject = useManagerRejectLeave()
  const active = mode === 'manager' ? managerReject : reject
  if (!requestId) return null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!note.trim()) {
      toast.error('A reason is required')
      return
    }
    try {
      await active.mutateAsync({ id: requestId!, decisionNote: note.trim() })
      toast.success(mode === 'manager' ? 'Rejected — HR can still override' : 'Request rejected')
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Reject failed'))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Reject leave request"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    >
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-xl border border-border bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3
            className="text-lg text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Reject leave request
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink text-lg leading-none px-2 py-1 rounded hover:bg-warm cursor-pointer"
          >
            ×
          </button>
        </div>
        <div className="px-5 py-4">
          <label className="block text-xs font-medium text-muted mb-1">Reason for rejection</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={500}
            className="w-full border border-border rounded px-3 py-2 text-sm"
            required
          />
        </div>
        <div className="px-5 py-3 border-t border-border flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted hover:text-ink px-3 py-1.5 rounded hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={active.isPending}
            className="text-sm bg-destructive text-white px-4 py-1.5 rounded hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {active.isPending ? 'Rejecting…' : 'Reject'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
