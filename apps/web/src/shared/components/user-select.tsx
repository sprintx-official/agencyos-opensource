import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { useAuthStore } from '@/shared/lib/auth'
import { UserAvatar } from './user-avatar'
import { PANEL_MAX_HEIGHT, PANEL_WIDTH, anchoredPosition } from './user-select-position'

export interface UserSelectValue {
  id: string
  firstName: string
  lastName: string
  avatarUrl?: string | null
  designation?: string | null
  email?: string
}

const fullName = (u: { firstName: string; lastName: string }) =>
  `${u.firstName} ${u.lastName}`.trim()

function useAnchoredPosition(
  triggerRef: React.RefObject<HTMLElement | null>,
  panelRef: React.RefObject<HTMLElement | null>,
  open: boolean,
) {
  const [pos, setPos] = useState({ top: 0, left: 0 })
  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return
    // Measured after the portal mounts, so a short list is not pushed far above its trigger.
    const height = panelRef.current?.offsetHeight ?? PANEL_MAX_HEIGHT
    setPos(
      anchoredPosition(triggerRef.current.getBoundingClientRect(), height, {
        width: window.innerWidth,
        height: window.innerHeight,
      }),
    )
  }, [open, triggerRef, panelRef])
  return pos
}

function SearchIcon() {
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0 text-muted"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
      />
    </svg>
  )
}

function ClearIcon() {
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0 text-muted"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2.5}
      aria-label="Unassign"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
      {children}
    </div>
  )
}

function PersonRow({
  user,
  selected,
  active,
  suffix,
  onPick,
  onHover,
}: {
  user: UserSelectValue
  selected: boolean
  active: boolean
  suffix?: string
  onPick: () => void
  onHover: () => void
}) {
  const name = fullName(user)
  const secondary = user.designation ?? user.email ?? null
  return (
    <button
      type="button"
      onClick={onPick}
      onMouseEnter={onHover}
      title={selected ? 'Click to unassign' : name}
      className={`group/person flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
        active ? 'bg-warm' : ''
      } ${selected ? 'bg-warm/60' : ''}`}
    >
      <UserAvatar
        name={name}
        src={user.avatarUrl}
        size="sm"
        className={selected ? 'ring-2 ring-ink ring-offset-1' : ''}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] text-ink">
          {name}
          {suffix ? <span className="ml-1 text-muted">{suffix}</span> : null}
        </span>
        {secondary ? (
          <span className="block truncate text-[11px] text-muted">{secondary}</span>
        ) : null}
      </span>
      {selected && <ClearIcon />}
    </button>
  )
}

export function UserSelect({
  value,
  getUsers,
  onChange,
  placeholder = '— unassigned',
  triggerClassName = '',
  ariaLabel,
  disabled = false,
}: {
  value: UserSelectValue | null
  getUsers: () => UserSelectValue[]
  onChange: (userId: string | null) => Promise<void> | void
  placeholder?: string
  triggerClassName?: string
  ariaLabel?: string
  disabled?: boolean
}) {
  const createPortal = useModalPortal(() => {
    setOpen(false)
  })
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const currentUserId = useAuthStore((s) => s.user?.id ?? null)
  const pos = useAnchoredPosition(triggerRef, panelRef, open)

  const ordered = useMemo(() => {
    if (!open) return []
    const q = query.trim().toLowerCase()
    const seen = new Set<string>()
    const matches = getUsers().filter((u) => {
      if (u.id === value?.id || seen.has(u.id)) return false
      seen.add(u.id)
      if (!q) return true
      return `${fullName(u)} ${u.email ?? ''}`.toLowerCase().includes(q)
    })
    return matches.sort((a, b) => {
      if (a.id === currentUserId) return -1
      if (b.id === currentUserId) return 1
      return fullName(a).localeCompare(fullName(b))
    })
  }, [open, getUsers, query, currentUserId, value?.id])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(-1)
      searchRef.current?.focus()
    }
  }, [open])

  useEffect(() => setActiveIndex(query.trim() ? 0 : -1), [query])

  async function pick(userId: string | null) {
    setOpen(false)
    if (userId !== (value?.id ?? null)) await onChange(userId)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (ordered.length === 0) return
      setActiveIndex((i) => {
        if (i < 0) return e.key === 'ArrowDown' ? 0 : ordered.length - 1
        const next = e.key === 'ArrowDown' ? i + 1 : i - 1
        if (next < 0) return ordered.length - 1
        if (next >= ordered.length) return 0
        return next
      })
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const picked = activeIndex >= 0 ? ordered[activeIndex] : undefined
      if (picked) void pick(picked.id)
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        aria-label={ariaLabel}
        aria-expanded={open}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`-mx-1 flex w-full items-center gap-1.5 truncate rounded px-1 py-0.5 text-left transition-colors hover:bg-warm/50 ${
          disabled ? 'cursor-default' : 'cursor-pointer'
        } ${triggerClassName}`}
      >
        {value ? (
          <>
            <UserAvatar name={fullName(value)} src={value.avatarUrl} size="xs" />
            <span className="truncate text-[12px] text-ink">{fullName(value)}</span>
          </>
        ) : (
          <span className="truncate text-[12px] text-muted">{placeholder}</span>
        )}
      </button>

      {open &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[110]" onClick={() => setOpen(false)} />
            <div
              ref={panelRef}
              data-user-select-panel
              className="fixed z-[111] flex flex-col overflow-hidden rounded-xl border border-border bg-white shadow-xl"
              style={{
                top: pos.top,
                left: pos.left,
                width: PANEL_WIDTH,
                maxHeight: PANEL_MAX_HEIGHT,
              }}
              onKeyDown={onKeyDown}
            >
              <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
                <SearchIcon />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search people…"
                  className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-muted"
                />
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-1">
                {value && (
                  <>
                    <SectionLabel>Assigned</SectionLabel>
                    <PersonRow
                      user={value}
                      selected
                      active={false}
                      onPick={() => pick(null)}
                      onHover={() => undefined}
                    />
                  </>
                )}

                <SectionLabel>People</SectionLabel>
                {ordered.length === 0 ? (
                  <p className="px-2.5 py-3 text-[12px] text-muted">No people found</p>
                ) : (
                  ordered.map((u, i) => (
                    <PersonRow
                      key={u.id}
                      user={u}
                      selected={value?.id === u.id}
                      active={i === activeIndex}
                      suffix={u.id === currentUserId ? '(Me)' : undefined}
                      onPick={() => pick(u.id)}
                      onHover={() => setActiveIndex(i)}
                    />
                  ))
                )}
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  )
}
