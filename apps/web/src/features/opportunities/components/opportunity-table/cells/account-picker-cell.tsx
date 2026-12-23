import { useMemo, useRef, useState } from 'react'
import { DropdownPopover } from '@/features/accounts/components/account-table/cells/dropdown-popover'
import type { AccountOption } from '../column-types'

interface Props {
  value: { id: string; name: string } | null | undefined
  getAccounts: () => AccountOption[]
  onChange: (accountId: string | null) => Promise<void>
}

export function AccountPickerCell({ value, getAccounts, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)

  const accounts = useMemo(() => getAccounts(), [getAccounts])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return accounts
    return accounts.filter((a) => a.name.toLowerCase().includes(q))
  }, [accounts, search])

  async function pick(id: string | null) {
    setOpen(false)
    setSearch('')
    if (id !== (value?.id ?? null)) await onChange(id)
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-left w-full truncate text-sm hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 transition-colors cursor-pointer"
      >
        {value ? (
          <span className="text-sm">{value.name}</span>
        ) : (
          <span className="text-[11px] text-muted/50">—</span>
        )}
      </button>
      <DropdownPopover
        triggerRef={triggerRef}
        open={open}
        onClose={() => {
          setOpen(false)
          setSearch('')
        }}
        minWidth={240}
      >
        <div className="sticky top-0 z-10 p-2 bg-white border-b border-border">
          <input
            autoFocus
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search accounts..."
            className="w-full px-2 py-1 text-xs border border-border rounded outline-none focus:ring-1 focus:ring-ink/20"
          />
        </div>
        <button
          type="button"
          onClick={() => pick(null)}
          className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
            value === null ? 'font-semibold' : ''
          }`}
        >
          <span className="text-muted">— None</span>
        </button>
        {filtered.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => pick(a.id)}
            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
              a.id === value?.id ? 'font-semibold' : ''
            }`}
          >
            {a.name}
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="px-3 py-3 text-xs text-muted text-center">No accounts found</div>
        )}
      </DropdownPopover>
    </>
  )
}
