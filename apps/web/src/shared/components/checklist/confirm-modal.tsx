import { Modal } from '@/shared/components/modal/modal'

interface Props {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel: string
  pending?: boolean
  danger?: boolean
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  pending,
  danger,
}: Props) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className="bg-white rounded-2xl border border-border shadow-2xl w-full max-w-sm mx-4 sm:mx-0 modal-panel">
        <div className="px-6 pt-6 pb-2">
          <h2
            className="text-xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {title}
          </h2>
          <p className="text-sm text-muted mt-2">{message}</p>
        </div>
        <div className="flex items-center justify-end gap-2 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted hover:text-ink px-3 py-1.5 rounded hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className={`text-sm text-white px-4 py-2 rounded-lg hover:opacity-90 disabled:opacity-50 cursor-pointer ${danger ? 'bg-destructive' : 'bg-ink'}`}
          >
            {pending ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}
