import { useEffect, useRef } from 'react'

export interface ContextMenuItem {
  label: string
  onClick: () => void
  danger?: boolean
}

interface Props {
  position: { x: number; y: number }
  items: ContextMenuItem[]
  onClose: () => void
}

export function ConversationContextMenu({ position, items, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      className="fixed z-50 min-w-[160px] bg-white border border-border rounded-lg shadow-lg py-1"
      style={{ top: position.y, left: position.x }}
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => {
            item.onClick()
            onClose()
          }}
          className={`w-full text-left px-3 py-1.5 text-[13px] transition-colors ${
            item.danger ? 'text-red-600 hover:bg-red-50' : 'text-ink hover:bg-warm'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
