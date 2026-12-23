import { Modal } from '@/shared/components/modal'

import { X } from 'lucide-react'

interface Props {
  open: boolean
  pending?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function CheckoutConfirmModal({ open, pending, onConfirm, onClose }: Props) {
  if (!open) return null

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabelledBy="checkout-confirm-heading"
      className="theme-light fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-0 top-0 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-warm"
          >
            <X className="h-4 w-4" />
          </button>
          <h2
            id="checkout-confirm-heading"
            className="text-2xl font-medium text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Check out for the day?
          </h2>
          <p className="mt-2 text-sm text-muted">
            This closes your attendance record for today. You won&apos;t be able to log more time
            without an admin re-opening it.
          </p>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="inline-flex h-10 cursor-pointer items-center rounded-full border border-border bg-transparent px-4 text-sm font-medium text-ink transition hover:bg-warm disabled:cursor-not-allowed disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="inline-flex h-10 cursor-pointer items-center rounded-full bg-ink px-5 text-sm font-medium text-surface transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? 'Checking out…' : 'Check out'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
