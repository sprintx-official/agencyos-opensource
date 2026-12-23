interface TeamContextMenuProps {
  x: number
  y: number
  teamName: string
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
}

export function TeamContextMenu({
  x,
  y,
  teamName,
  onClose,
  onEdit,
  onDelete,
}: TeamContextMenuProps) {
  const itemCls = 'w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors'

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div
        className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]"
        style={{ left: x, top: y }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider">
          {teamName}
        </p>
        <button
          className={itemCls}
          onClick={() => {
            onEdit()
            onClose()
          }}
        >
          Edit
        </button>
        <div className="my-1 border-t border-border" />
        <button
          className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 transition-colors"
          onClick={() => {
            onDelete()
            onClose()
          }}
        >
          Delete
        </button>
      </div>
    </div>
  )
}
