import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

type Option = { id: string; name: string }

interface SearchSelectProps {
  allowEmpty?: boolean
  id?: string
  options: Option[]
  value: string
  onChange: (v: string) => void
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
  variant?: 'property' | 'breadcrumb' | 'cell' | 'form'
  emptyLabel?: string
  className?: string
  searchPlaceholder?: string
}

export function SearchSelect({
  id,
  allowEmpty = true,
  options,
  value,
  onChange,
  placeholder = '—',
  disabled = false,
  ariaLabel,
  variant = 'property',
  searchPlaceholder = 'Search...',
  emptyLabel = '— None',
  className = '',
}: SearchSelectProps) {
  const createPortal = useModalPortal(() => {
    close()
    restoreFocus()
  })
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(-1)
  const listId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{
    top: number
    left: number
    width: number
    openUp: boolean
  } | null>(null)

  const selected = options.find((o) => o.id === value)
  const query = search.trim().toLowerCase()
  const filtered = query ? options.filter((o) => o.name.toLowerCase().includes(query)) : options

  const choices =
    search.trim() || !allowEmpty ? filtered : [{ id: '', name: emptyLabel }, ...filtered]

  const close = useCallback(() => {
    setOpen(false)
    setSearch('')
    setActiveIndex(-1)
  }, [])

  function restoreFocus() {
    const cell = triggerRef.current?.closest<HTMLElement>('[data-cell-id]')
    if (cell) cell.focus()
    else triggerRef.current?.focus()
  }

  function pick(id: string) {
    if (id !== value) onChange(id)
    close()
    restoreFocus()
  }

  useEffect(() => {
    dropdownRef.current
      ?.querySelectorAll<HTMLElement>('[role=option]')
      [activeIndex]?.scrollIntoView?.({ block: 'nearest' })
  }, [activeIndex])

  useEffect(() => {
    function onDown(e: MouseEvent) {
      const target = e.target as Node
      if (!triggerRef.current?.contains(target) && !dropdownRef.current?.contains(target)) close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [close])

  useLayoutEffect(() => {
    if (!open) {
      setPos(null)
      return
    }
    function update() {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.min(
        variant === 'cell' ? 300 : Math.max(rect.width, 280),
        window.innerWidth - 16,
      )
      const spaceBelow = window.innerHeight - rect.bottom
      const openUp = spaceBelow < 260 && rect.top > spaceBelow
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
      setPos({ top: openUp ? rect.top - 4 : rect.bottom + 4, left, width, openUp })
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [open, variant])

  return (
    <div
      className={cn(
        'relative inline-flex min-w-0',
        (variant === 'cell' || variant === 'form') && 'w-full',
        className,
      )}
    >
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => {
          if (open) close()
          else setOpen(true)
        }}
        className={
          variant === 'form'
            ? 'flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-white px-2.5 text-left text-xs text-ink hover:border-ink/30 focus:outline-none focus:ring-1 focus:ring-ink/20 disabled:cursor-not-allowed disabled:opacity-50'
            : variant === 'cell'
              ? '-mx-1 flex h-6 w-full min-w-0 items-center gap-1 rounded px-1 py-0.5 text-left text-sm leading-5 hover:bg-warm/50 focus:outline-none disabled:cursor-default disabled:opacity-50'
              : variant === 'breadcrumb'
                ? 'inline-flex min-w-0 max-w-[105px] cursor-pointer items-center gap-1 rounded-md border-none bg-transparent px-1 py-1 text-left text-xs text-muted transition-colors hover:bg-warm hover:text-ink disabled:cursor-default disabled:opacity-70 sm:max-w-[180px]'
                : 'inline-flex max-w-[140px] cursor-pointer items-center gap-1 rounded-md border-none bg-transparent px-2 py-1 text-right text-xs font-medium text-ink transition-colors hover:bg-warm disabled:cursor-not-allowed disabled:opacity-50 lg:max-w-[240px] lg:px-0 lg:text-left'
        }
        title={selected?.name}
      >
        <span className="truncate">{selected?.name ?? placeholder}</span>
        {variant !== 'cell' && (
          <ChevronDown
            className={cn('size-3 shrink-0 text-muted', variant !== 'form' && 'hidden lg:block')}
          />
        )}
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={dropdownRef}
            role="listbox"
            id={listId}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Tab') {
                close()
                restoreFocus()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                close()
                restoreFocus()
              } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                if (!choices.length) return
                setActiveIndex((index) => {
                  if (index < 0) return e.key === 'ArrowDown' ? 0 : choices.length - 1
                  return (
                    (index + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length
                  )
                })
              } else if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
                e.preventDefault()
                const option = choices[activeIndex >= 0 ? activeIndex : search.trim() ? 0 : -1]
                if (option) pick(option.id)
              }
            }}
            aria-label={ariaLabel ? `${ariaLabel} options` : 'Select property value'}
            style={{
              position: 'fixed',
              top: pos.openUp ? undefined : pos.top,
              bottom: pos.openUp ? window.innerHeight - pos.top : undefined,
              left: pos.left,
              width: pos.width,
            }}
            className="z-[9999] bg-white border border-border rounded-lg shadow-lg overflow-hidden"
          >
            <div className="p-2 border-b border-border">
              <input
                autoFocus
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setActiveIndex(-1)
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                role="combobox"
                aria-expanded
                aria-controls={listId}
                aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
                className="w-full px-2.5 py-1.5 text-xs border border-border rounded-md outline-none focus:ring-1 focus:ring-ink/20"
              />
            </div>
            <div className="max-h-52 overflow-y-auto">
              {choices.map((opt, index) => (
                <button
                  key={opt.id}
                  id={`${listId}-${index}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={opt.id === value}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => pick(opt.id)}
                  className={`w-full cursor-pointer px-3 py-2 text-left text-xs hover:bg-warm flex items-center gap-1.5 ${index === activeIndex ? 'bg-warm' : ''} ${opt.id === value ? 'font-medium text-ink' : 'text-ink'}`}
                >
                  {opt.id === value && <span className="text-accent text-[10px]">✓</span>}
                  <span className="truncate">{opt.name}</span>
                </button>
              ))}
              {filtered.length === 0 && (
                <div className="px-3 py-3 text-xs text-muted text-center">No results</div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
