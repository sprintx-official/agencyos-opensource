import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Info } from 'lucide-react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import type { UnestimatedTaskDTO } from '../types'

export function UnestimatedTasksPopover({ tasks }: { tasks: UnestimatedTaskDTO[] }) {
  const navigate = useNavigate()
  const location = useLocation()
  const panelRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null)
  const adjusted = useClampToViewport(panelRef, position)

  const open = position !== null
  const close = () => setPosition(null)

  useEffect(() => {
    if (!open) return
    const onMouseDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKey)
    // fixed popover is anchored to viewport coords captured on open — close on scroll/resize so it can't drift
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (open) return close()
    const rect = e.currentTarget.getBoundingClientRect()
    setPosition({ x: rect.left, y: rect.bottom + 6 })
  }

  const openTask = (id: string) => {
    close()
    navigate(`/tasks/${id}`, { state: { backgroundLocation: location } })
  }

  const n = tasks.length

  return (
    <div className="mt-4 pt-3 border-t border-border flex items-center gap-1.5 text-xs text-muted">
      <span>
        {n} task{n === 1 ? '' : 's'} unestimated — not counted above
      </span>
      <button
        type="button"
        aria-label="Show unestimated tasks"
        onClick={toggle}
        className="grid place-items-center w-4 h-4 rounded-full text-muted hover:text-ink transition-colors"
      >
        <Info size={13} />
      </button>

      {open && (
        <div
          ref={panelRef}
          className="fixed z-50 w-72 bg-white border border-border rounded-xl shadow-lg overflow-hidden"
          style={{ left: adjusted?.left ?? position!.x, top: adjusted?.top ?? position!.y }}
        >
          <div className="px-3.5 py-2.5 border-b border-border">
            <p className="text-xs font-semibold text-ink">Unestimated tasks · {n}</p>
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {tasks.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => openTask(t.id)}
                  className="w-full text-left px-3.5 py-2 hover:bg-warm transition-colors"
                >
                  <p className="text-[13px] font-medium text-ink line-clamp-1" title={t.title}>
                    {t.title}
                  </p>
                  {t.project && (
                    <p className="text-[11px] text-muted line-clamp-1" title={t.project.name}>
                      {t.project.name}
                    </p>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
