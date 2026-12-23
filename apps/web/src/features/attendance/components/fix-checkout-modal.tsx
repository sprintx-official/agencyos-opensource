import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { useSetCheckoutTime } from '../api'
import type { AttendanceRecordDTO } from '../types'
import { toast } from 'sonner'
import { TimePicker } from './time-picker'

interface Props {
  record: AttendanceRecordDTO
  onClose: () => void
}

function defaultCheckout(rec: AttendanceRecordDTO): string {
  const lastSeg = [...rec.segments].reverse().find((s) => s.startedAt)
  const base = lastSeg
    ? new Date(lastSeg.endedAt ?? lastSeg.startedAt)
    : new Date(rec.checkedInAt ?? rec.date)
  base.setMinutes(base.getMinutes() + 1)
  return base.toTimeString().slice(0, 5)
}

export function FixCheckoutModal({ record, onClose }: Props) {
  const set = useSetCheckoutTime()
  const [time, setTime] = useState(defaultCheckout(record))
  const [note, setNote] = useState('')

  function submit() {
    const [h, m] = time.split(':').map(Number)
    const out = new Date(record.checkedInAt ?? record.date)
    out.setHours(h, m, 0, 0)
    set.mutate(
      { id: record.id, checkedOutAt: out.toISOString(), note: note || null },
      {
        onSuccess: () => {
          toast.success('Checkout time set')
          onClose()
        },
        onError: () => toast.error('Failed to set checkout time'),
      },
    )
  }

  if (!record.checkedInAt) return null

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Fix checkout"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    >
      <div
        className="w-full max-w-md rounded-xl border border-border bg-white p-5 shadow-xl sm:max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          className="text-lg font-medium"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Set checkout time
        </h3>
        <p className="mt-1 text-xs text-muted">
          Checked in at{' '}
          {record.checkedInAt
            ? new Date(record.checkedInAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
              })
            : '—'}
        </p>

        <label className="mt-4 block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
            Checkout time
          </span>
          <TimePicker value={time} onChange={setTime} ariaLabel="Checkout time" />
        </label>

        <label className="mt-3 block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
            Note (optional)
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="confirmed with user — finished at 5:30"
            className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-accent focus:outline-none"
          />
        </label>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-border px-4 py-1.5 text-sm text-ink hover:bg-warm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={set.isPending}
            onClick={submit}
            className="rounded-full bg-accent px-4 py-1.5 text-sm text-surface hover:bg-ink disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </div>
    </Modal>
  )
}
