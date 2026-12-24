import { useState } from 'react'
import { ConfirmModal } from '@/shared/components/checklist'

interface Props {
  selectedCount: number
  pendingAction: 'create' | 'dismiss' | null
  onCreate: () => void
  onDismiss: () => void
  onClear: () => void
}

export function CareersEmailBulkActions({
  selectedCount,
  pendingAction,
  onCreate,
  onDismiss,
  onClear,
}: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const pending = pendingAction !== null

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-white px-4 py-3 shadow-sm">
        <span className="text-sm font-medium text-ink">{selectedCount} selected</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onClear}
            disabled={pending}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted hover:bg-warm hover:text-ink disabled:opacity-50"
          >
            Clear
          </button>
          <button
            data-manage="hiring"
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={pending}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            Dismiss selected
          </button>
          <button
            type="button"
            onClick={onCreate}
            disabled={pending}
            className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            {pendingAction === 'create'
              ? `Creating ${selectedCount} candidates…`
              : 'Create selected'}
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false)
          onDismiss()
        }}
        pending={pendingAction === 'dismiss'}
        title="Dismiss selected applications?"
        message="They will be hidden from AgencyOS. The original mailbox emails will not be deleted."
        confirmLabel="Dismiss applications"
        danger
      />
    </>
  )
}
