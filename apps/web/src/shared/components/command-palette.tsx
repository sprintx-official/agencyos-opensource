import { Modal } from '@/shared/components/modal'
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { useCommandPaletteSearch } from '@/shared/hooks/use-command-palette-search'
import { useAuthStore } from '@/shared/lib/auth'
import { mayManage, useCanSee } from '@/shared/lib/access'
import { useImportChatStore } from '@/features/import-chat/import-chat-store'
import { IconBox, iconBgColor } from './command-palette-icons'
import { allQuickActions, allNavItems, type ResultItem } from './command-palette-items'

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { accounts: apiAccounts, projects: apiProjects } = useCommandPaletteSearch(query)
  const canSee = useCanSee()
  const accessRole = useAuthStore((s) => s.user?.accessRole)

  const navItems = useMemo(() => allNavItems.filter(canSee), [canSee])

  const quickActions = useMemo(
    () =>
      // Quick actions create things, so they need manage access.
      allQuickActions.filter(
        (item) => canSee(item) && mayManage(accessRole?.modules, '', item.path),
      ),
    [canSee, accessRole],
  )

  const filteredQuickActions = useMemo(() => {
    if (!query) return quickActions
    const q = query.toLowerCase()
    return quickActions.filter((a) => a.label.toLowerCase().includes(q))
  }, [query, quickActions])

  const filteredNavItems = useMemo(() => {
    if (!query) return navItems
    const q = query.toLowerCase()
    return navItems.filter((n) => n.label.toLowerCase().includes(q))
  }, [query, navItems])

  const allResults = useMemo(() => {
    if (!query) return [...quickActions, ...navItems]
    return [...filteredNavItems, ...filteredQuickActions, ...apiAccounts, ...apiProjects]
  }, [
    query,
    quickActions,
    filteredNavItems,
    filteredQuickActions,
    apiAccounts,
    apiProjects,
    navItems,
  ])

  useEffect(() => {
    setActiveIndex(0)
  }, [allResults.length])

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
    setActiveIndex(0)
  }, [])

  const selectItem = useCallback(
    (item: ResultItem) => {
      if (item.path === '/import') {
        useImportChatStore.getState().open()
      } else {
        navigate(item.path)
      }
      close()
    },
    [navigate, close],
  )

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen((prev) => !prev)
        if (!open) {
          setQuery('')
          setActiveIndex(0)
        }
      }
    }
    function handleOpenSearch() {
      setOpen(true)
      setQuery('')
      setActiveIndex(0)
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('agency:open-search', handleOpenSearch)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('agency:open-search', handleOpenSearch)
    }
  }, [open, close])

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open])

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((prev) => (prev + 1) % allResults.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((prev) => (prev - 1 + allResults.length) % allResults.length)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const item = allResults[activeIndex]
        if (item) selectItem(item)
      }
    },
    [allResults, activeIndex, selectItem],
  )

  useEffect(() => {
    if (!listRef.current) return
    const active = listRef.current.querySelector('[data-active="true"]')
    if (active) {
      active.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex])

  if (!open) return null

  // Calculate flat index offset for each section
  let flatIndex = 0

  function renderRow(item: ResultItem, idx: number) {
    const isActive = idx === activeIndex
    const bgColor = iconBgColor(item.icon)
    return (
      <div
        key={item.path + item.label}
        data-active={isActive}
        className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
          isActive ? 'bg-warm' : 'hover:bg-warm/60'
        }`}
        onMouseEnter={() => setActiveIndex(idx)}
        onClick={() => selectItem(item)}
      >
        <IconBox icon={item.icon} className={bgColor} />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-ink truncate">{item.label}</p>
          {item.subtitle && <p className="text-xs text-muted truncate">{item.subtitle}</p>}
        </div>
        <span className="text-[10px] text-muted flex-shrink-0">{item.type}</span>
      </div>
    )
  }

  function renderSection(title: string, items: ResultItem[]) {
    if (items.length === 0) return null
    const startIndex = flatIndex
    flatIndex += items.length
    return (
      <div key={title}>
        <div className="text-[10px] uppercase tracking-wider text-muted px-4 py-2">{title}</div>
        {items.map((item, i) => renderRow(item, startIndex + i))}
      </div>
    )
  }

  const hasResults = allResults.length > 0

  flatIndex = 0
  const sections: React.ReactNode[] = []
  if (!query) {
    sections.push(renderSection('Quick Actions', quickActions))
    sections.push(renderSection('Navigation', navItems))
  } else {
    sections.push(renderSection('Navigation', filteredNavItems))
    sections.push(renderSection('Quick Actions', filteredQuickActions))
    sections.push(renderSection('Accounts', apiAccounts))
    sections.push(renderSection('Projects', apiProjects))
  }

  return (
    <Modal
      open
      onClose={close}
      unstyled
      ariaLabel="Search AgencyOS"
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/40 pt-[15vh]"
    >
      {/* Backdrop */}

      {/* Dialog */}
      <div
        className="relative max-w-xl w-full mx-4 bg-white rounded-xl border border-border shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border">
          <svg
            className="w-4 h-4 text-muted flex-shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search or jump to..."
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-muted outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-muted bg-stone-100 rounded border border-border font-mono">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-[60vh] overflow-y-auto">
          {hasResults ? (
            sections
          ) : (
            <div className="px-4 py-8 text-center text-sm text-muted">
              No results found for &ldquo;{query}&rdquo;
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-border flex items-center gap-4 text-[10px] text-muted">
          <span>&uarr;&darr; Navigate</span>
          <span>&crarr; Open</span>
          <span>ESC Close</span>
        </div>
      </div>
    </Modal>
  )
}
