import type { AccountOwnerScope } from '../account-owner-scope'

interface Props {
  value: AccountOwnerScope
  onChange: (next: AccountOwnerScope) => void
}

const PILLS: Array<{ key: AccountOwnerScope; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'me', label: 'Mine' },
]

export function AccountOwnerPills({ value, onChange }: Props) {
  return (
    <div className="flex items-center gap-1">
      {PILLS.map((pill) => {
        const active = value === pill.key
        return (
          <button
            key={pill.key}
            type="button"
            onClick={() => onChange(pill.key)}
            aria-pressed={active}
            className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
              active ? 'bg-ink text-surface' : 'text-muted hover:bg-warm'
            }`}
          >
            {pill.label}
          </button>
        )
      })}
    </div>
  )
}
