import type { UserRole } from '@agencyos/types'
import { roleLabel } from '@/shared/lib/constants'

export type RoleFilterValue = UserRole | 'ALL'

const ROLE_ORDER: UserRole[] = ['BUILDER', 'BD', 'BD_MANAGER', 'BD_INTERN', 'TEAM_LEAD', 'HR']

export function RoleFilter({
  roles,
  value,
  counts,
  onChange,
}: {
  roles: UserRole[]
  value: RoleFilterValue
  counts: Record<string, number>
  onChange: (value: RoleFilterValue) => void
}) {
  const present = ROLE_ORDER.filter((r) => roles.includes(r))
  const options: RoleFilterValue[] = ['ALL', ...present]

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {options.map((opt) => {
        const active = opt === value
        const label = opt === 'ALL' ? 'All' : roleLabel[opt]
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              active
                ? 'bg-ink text-white'
                : 'text-muted hover:text-ink hover:bg-warm border border-border'
            }`}
          >
            {label}
            <span className={`ml-1.5 tabular-nums ${active ? 'text-white/60' : 'text-muted/50'}`}>
              {counts[opt] ?? 0}
            </span>
          </button>
        )
      })}
    </div>
  )
}
