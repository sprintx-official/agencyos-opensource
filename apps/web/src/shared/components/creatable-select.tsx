import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import {
  CREATABLE_SELECT_DROPDOWN_CLASS,
  getCreatableSelectPortalTarget,
} from './creatable-select-utils'

interface Option {
  value: string
  label: string
  subtitle?: string
}

interface CreatableSelectProps {
  options: Option[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  isLoading?: boolean
  disabled?: boolean
  createLabel?: string
  renderCreateForm?: (props: {
    onCreated: (newOption: Option) => void
    onCancel: () => void
  }) => React.ReactNode
  className?: string
  triggerClassName?: string
  searchable?: boolean
}

export function CreatableSelect({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  isLoading,
  disabled,
  createLabel = '+ Create new',
  renderCreateForm,
  className = '',
  triggerClassName,
  searchable = true,
}: CreatableSelectProps) {
  const createPortal = useModalPortal(() => {
    close()
  })
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [position, setPosition] = useState<{
    top: number
    left: number
    width: number
    openUp: boolean
  } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  function close() {
    setIsOpen(false)
    setShowCreateForm(false)
    setSearch('')
  }

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node
      const insideTrigger = containerRef.current?.contains(target)
      const insideDropdown = dropdownRef.current?.contains(target)
      if (!insideTrigger && !insideDropdown) close()
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // Repositions on scroll/resize; closes if the trigger leaves the viewport
  useLayoutEffect(() => {
    if (!isOpen) {
      setPosition(null)
      return
    }

    function update() {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const viewportH = window.innerHeight
      const dropdownH = 320 // matches max-h-72 plus search input
      const spaceBelow = viewportH - rect.bottom
      const spaceAbove = rect.top
      const openUp = spaceBelow < dropdownH && spaceAbove > spaceBelow
      setPosition({
        top: openUp ? rect.top - 4 : rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        openUp,
      })
    }

    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [isOpen])

  const selectedOption = options.find((o) => o.value === value)

  const filtered = search
    ? options.filter(
        (o) =>
          o.label.toLowerCase().includes(search.toLowerCase()) ||
          o.subtitle?.toLowerCase().includes(search.toLowerCase()),
      )
    : options

  function handleSelect(val: string) {
    onChange(val)
    close()
  }

  function handleCreated(newOption: Option) {
    handleSelect(newOption.value)
  }

  const portalTarget = getCreatableSelectPortalTarget(containerRef.current, document.body)

  const baseClass =
    triggerClassName ??
    'w-full px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink bg-white outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all cursor-pointer'

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Trigger */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          setIsOpen(!isOpen)
          setTimeout(() => inputRef.current?.focus(), 0)
        }}
        className={`${baseClass} text-left flex items-center justify-between ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <span className={selectedOption ? 'text-ink' : 'text-muted'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <svg
          className="w-4 h-4 text-muted shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen &&
        position &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              top: position.openUp ? undefined : position.top,
              bottom: position.openUp ? window.innerHeight - position.top : undefined,
              left: position.left,
              width: position.width,
            }}
            className={CREATABLE_SELECT_DROPDOWN_CLASS}
          >
            {/* Search input */}
            {searchable && (
              <div className="sticky top-0 z-10 p-2 bg-white border-b border-border">
                <input
                  ref={inputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full px-2.5 py-1.5 text-sm border border-border rounded-md outline-none focus:ring-1 focus:ring-ink/20"
                />
              </div>
            )}

            {/* Options */}
            {isLoading ? (
              <div className="px-3 py-4 text-sm text-muted text-center">Loading...</div>
            ) : (
              <>
                {filtered.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors ${
                      opt.value === value ? 'bg-gray-50 font-medium' : ''
                    }`}
                  >
                    <div>{opt.label}</div>
                    {opt.subtitle && (
                      <div className="text-xs text-muted mt-0.5">{opt.subtitle}</div>
                    )}
                  </button>
                ))}
                {filtered.length === 0 && !showCreateForm && (
                  <div className="px-3 py-3 text-sm text-muted text-center">No results found</div>
                )}
              </>
            )}

            {/* Create new option */}
            {renderCreateForm && !showCreateForm && (
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="w-full px-3 py-2.5 text-left text-sm font-medium text-blue-600 hover:bg-blue-50 border-t border-border transition-colors"
              >
                {createLabel}
              </button>
            )}

            {/* Inline create form */}
            {showCreateForm && renderCreateForm && (
              <div className="border-t border-border p-3 bg-gray-50/50">
                {renderCreateForm({
                  onCreated: handleCreated,
                  onCancel: () => setShowCreateForm(false),
                })}
              </div>
            )}
          </div>,
          portalTarget,
        )}
    </div>
  )
}
