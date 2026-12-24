import { useEffect, useRef } from 'react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import type { QuestionDTO } from '../../types'

export function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${className}`}
    >
      {children}
    </span>
  )
}

export function QuestionContextMenu({
  question,
  position,
  onClose,
  onEdit,
  onToggleActive,
  onDelete,
}: {
  question: QuestionDTO
  position: { x: number; y: number }
  onClose: () => void
  onEdit: () => void
  onToggleActive: () => void
  onDelete: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position)

  useClickOutside(ref, onClose)
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [onClose])

  const item = 'w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2'

  return (
    <div
      ref={ref}
      role="menu"
      className="fixed z-50 w-48 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
    >
      <button
        data-manage="hiring"
        className={item}
        onClick={() => {
          onEdit()
          onClose()
        }}
      >
        Edit question
      </button>
      <button
        data-manage="hiring"
        className={item}
        onClick={() => {
          onToggleActive()
          onClose()
        }}
      >
        {question.isActive ? 'Mark inactive' : 'Mark active'}
      </button>
      <div className="border-t border-border my-1" />
      <button
        data-manage="hiring"
        className={`${item} text-red-600 hover:bg-red-50`}
        onClick={() => {
          onDelete()
          onClose()
        }}
      >
        Delete question
      </button>
    </div>
  )
}
