import { useEffect, useRef } from 'react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'

type Props = {
  position: { x: number; y: number }
  onClose: () => void
  onDelete: () => void
}

export function EmployeeContextMenu({ position, onClose, onDelete }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position)

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      role="menu"
      onContextMenu={(event) => event.preventDefault()}
      className="fixed z-50 w-60 rounded-lg border border-border bg-white py-1 shadow-md"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
    >
      <button
        data-manage="employees"
        type="button"
        role="menuitem"
        onClick={() => {
          onDelete()
          onClose()
        }}
        className="w-full px-3 py-2 text-left text-xs text-red-600 hover:bg-red-50"
      >
        Delete employee record
      </button>
    </div>
  )
}
