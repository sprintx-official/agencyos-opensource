interface TrashContextMenuProps {
  x: number
  y: number
  itemName: string
  onClose: () => void
  onRestore: () => void
  onPermanentDelete: () => void
}

export function TrashContextMenu({
  x,
  y,
  itemName,
  onClose,
  onRestore,
  onPermanentDelete,
}: TrashContextMenuProps) {
  const itemCls = 'w-full text-left px-3 py-1.5 text-xs transition-colors'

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
        className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[180px]"
        style={{ left: x, top: y }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider truncate max-w-[200px]">
          {itemName}
        </p>
        <button
          className={`${itemCls} text-ink hover:bg-warm`}
          onClick={() => {
            onRestore()
            onClose()
          }}
        >
          Restore
        </button>
        <div className="my-1 border-t border-border" />
        <button
          className={`${itemCls} text-red-600 hover:bg-red-50`}
          onClick={() => {
            onPermanentDelete()
            onClose()
          }}
        >
          Permanently Delete
        </button>
      </div>
    </div>
  )
}
