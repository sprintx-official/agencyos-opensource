import { Modal } from '@/shared/components/modal'
interface DeleteTeamConfirmProps {
  teamName: string
  onCancel: () => void
  onConfirm: () => void
}

export function DeleteTeamConfirm({ teamName, onCancel, onConfirm }: DeleteTeamConfirmProps) {
  return (
    <Modal
      open
      onClose={onCancel}
      unstyled
      ariaLabel="Delete team"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/10"
    >
      <div
        className="bg-white rounded-2xl border border-border shadow-lg p-6 max-w-sm w-full mx-4 sm:mx-0"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm text-muted mb-4">
          Delete team &ldquo;{teamName}&rdquo;? This cannot be undone.
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="border border-border text-ink hover:bg-gray-50 rounded-lg px-3 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="bg-red-600 text-white hover:bg-red-700 rounded-lg px-4 py-2 text-sm font-medium"
          >
            Delete
          </button>
        </div>
      </div>
    </Modal>
  )
}
