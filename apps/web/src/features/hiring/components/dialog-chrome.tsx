export function DialogHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <button
        type="button"
        onClick={onClose}
        className="text-muted hover:text-ink text-xl leading-none"
        aria-label="Close"
      >
        &times;
      </button>
    </div>
  )
}

export function DialogFooter({
  onClose,
  saving,
  submitLabel,
}: {
  onClose: () => void
  saving: boolean
  submitLabel: string
}) {
  return (
    <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
      <button
        type="button"
        onClick={onClose}
        className="border border-border text-ink hover:bg-gray-50 rounded-lg px-3 py-2 text-sm"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={saving}
        className="bg-accent text-white hover:bg-accent/90 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
      >
        {saving ? 'Saving…' : submitLabel}
      </button>
    </div>
  )
}
