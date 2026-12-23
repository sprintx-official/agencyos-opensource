import { useEffect, useLayoutEffect, useRef, useState } from 'react'

interface MenuItem {
  id: string
  label: string
  visible: boolean
  disabled?: boolean
}

interface ColumnHeaderMenuProps {
  position: { x: number; y: number }
  hideColumnId: string | null
  hideColumnLabel: string | null
  items: MenuItem[]
  onHide: () => void
  onToggle: (id: string) => void
  onShowAll: () => void
  onReset: () => void
  onClose: () => void
  actions?: { label: string; run: () => void }[]
}

export function ColumnHeaderMenu({
  position,
  hideColumnId,
  hideColumnLabel,
  items,
  onHide,
  onToggle,
  onShowAll,
  onReset,
  onClose,
  actions = [],
}: ColumnHeaderMenuProps) {
  const [showConfigure, setShowConfigure] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)
  useLayoutEffect(() => {
    if (ref.current) setHeight(ref.current.getBoundingClientRect().height)
  }, [showConfigure, search, items.length])
  useEffect(() => {
    ref.current?.querySelector('button')?.focus()
  }, [])

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const left = Math.max(8, Math.min(position.x, window.innerWidth - 232))
  const top = Math.max(8, Math.min(position.y, window.innerHeight - height - 8))

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={showConfigure ? 'Configure columns' : `${hideColumnLabel} column options`}
      className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 w-56 max-w-[calc(100vw-16px)] max-h-[min(360px,calc(100vh-16px))] overflow-y-auto"
      style={{ left, top }}
    >
      {!showConfigure ? (
        <>
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={action.run}
              className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm focus-visible:bg-warm focus-visible:outline-none"
            >
              {action.label}
            </button>
          ))}
          {hideColumnId && (
            <button
              type="button"
              onClick={onHide}
              className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm focus-visible:bg-warm focus-visible:outline-none"
            >
              Hide "{hideColumnLabel}"
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowConfigure(true)}
            className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm focus-visible:bg-warm focus-visible:outline-none"
          >
            Configure columns…
          </button>
          <button
            type="button"
            onClick={onShowAll}
            className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm focus-visible:bg-warm focus-visible:outline-none"
          >
            Show all
          </button>
          <button
            type="button"
            onClick={onReset}
            className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm focus-visible:bg-warm focus-visible:outline-none text-muted"
          >
            Reset to default
          </button>
        </>
      ) : (
        <>
          <p className="px-3 py-2 text-xs text-muted font-medium border-b border-border">
            Fields · {items.filter((it) => it.visible).length} shown
          </p>
          <div className="p-2">
            <input
              autoFocus
              aria-label="Search fields"
              placeholder="Search fields…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border border-border rounded px-2 py-1.5 text-xs outline-none focus:border-ink/40"
            />
          </div>
          {items
            .filter((it) => it.label.toLowerCase().includes(search.toLowerCase()))
            .map((it) => (
              <label
                key={it.id}
                className="flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-warm focus-visible:bg-warm focus-visible:outline-none cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={it.visible}
                  disabled={it.disabled}
                  onChange={() => onToggle(it.id)}
                  className="cursor-pointer"
                />
                {it.label}
              </label>
            ))}
          {!items.some((it) => it.label.toLowerCase().includes(search.toLowerCase())) && (
            <p className="px-3 py-2 text-xs text-muted">No matching fields</p>
          )}
        </>
      )}
    </div>
  )
}
