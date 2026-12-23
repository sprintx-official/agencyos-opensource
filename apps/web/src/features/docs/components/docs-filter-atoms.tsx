import React, { useState, useRef, useEffect } from 'react'
import { useClickOutside } from '@/shared/hooks/use-click-outside'

function ChevronIcon() {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="3 4.5 6 7.5 9 4.5" />
    </svg>
  )
}

export function Trigger({
  label,
  count,
  active,
  onClick,
}: {
  label: string
  count?: number
  active?: boolean
  onClick: () => void
}) {
  const showBadge = count != null && count > 0
  const isHighlighted = showBadge || active
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border transition-colors ${
        isHighlighted
          ? 'bg-ink text-surface border-ink'
          : 'bg-white border-border text-ink hover:bg-warm'
      }`}
    >
      <span>{label}</span>
      {showBadge && (
        <span
          className={`inline-flex items-center justify-center min-w-[16px] h-[16px] text-[10px] font-semibold rounded-full px-1 ${
            isHighlighted ? 'bg-surface/20 text-surface' : 'bg-accent text-white'
          }`}
        >
          {count}
        </span>
      )}
      <ChevronIcon />
    </button>
  )
}

export function Panel({
  children,
  onClose,
  width = 'w-64',
}: {
  children: React.ReactNode
  onClose: () => void
  width?: string
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className={`absolute top-full left-0 mt-1 bg-white border border-border rounded-lg shadow-lg py-2 z-50 ${width} max-h-[360px] overflow-y-auto`}
    >
      {children}
    </div>
  )
}

export function useMenu() {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  useClickOutside(wrapRef, () => setOpen(false))
  return { open, setOpen, wrapRef }
}

export function RadioRow({
  checked,
  label,
  onSelect,
}: {
  checked: boolean
  label: string
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-ink hover:bg-warm text-left"
    >
      <span
        className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border transition-colors ${
          checked ? 'border-ink' : 'border-border'
        }`}
      >
        {checked && <span className="w-2 h-2 rounded-full bg-ink" />}
      </span>
      <span className="truncate">{label}</span>
    </button>
  )
}

export function CheckRow({
  checked,
  label,
  onToggle,
  swatch,
}: {
  checked: boolean
  label: string
  onToggle: () => void
  swatch?: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-ink hover:bg-warm text-left"
    >
      <span
        className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded border transition-colors ${
          checked ? 'bg-ink border-ink text-surface' : 'border-border bg-white'
        }`}
      >
        {checked && (
          <svg
            viewBox="0 0 12 12"
            className="w-2.5 h-2.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <polyline points="2 6.5 5 9.5 10 3.5" />
          </svg>
        )}
      </span>
      {swatch && (
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: swatch }}
          aria-hidden
        />
      )}
      <span className="truncate">{label}</span>
    </button>
  )
}

export function toggleValue(list: string[] | undefined, value: string): string[] {
  const set = new Set(list ?? [])
  if (set.has(value)) set.delete(value)
  else set.add(value)
  return Array.from(set)
}
