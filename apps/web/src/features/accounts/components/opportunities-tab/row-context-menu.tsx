import { useState } from 'react'

interface RowContextMenuProps {
  position: { x: number; y: number }
  onClose: () => void
  onOpen: () => void
  onDelete: () => void
}

export function RowContextMenu({ position, onClose, onOpen, onDelete }: RowContextMenuProps) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  const maxX = window.innerWidth - 200
  const maxY = window.innerHeight - 120
  const x = Math.min(position.x, maxX)
  const y = Math.min(position.y, maxY)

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
        <button
          className={itemCls}
          onClick={() => {
            onOpen()
            onClose()
          }}
        >
          Open Opportunity
        </button>
        <div className="my-1 border-t border-border" />
        <button
          data-manage="accounts"
          className={`w-full text-left px-3 py-1.5 text-xs transition-colors ${
            confirmDelete
              ? 'text-red-700 bg-red-50 hover:bg-red-100 font-medium'
              : 'text-red-600 hover:bg-red-50'
          }`}
          onClick={() => {
            if (confirmDelete) {
              onDelete()
              onClose()
            } else {
              setConfirmDelete(true)
            }
          }}
        >
          {confirmDelete ? 'Confirm Delete?' : 'Delete'}
        </button>
      </div>
    </div>
  )
}
