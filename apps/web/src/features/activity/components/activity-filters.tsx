import { useMemo } from 'react'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { SelectMenu } from '@/shared/components/select-menu'
import { inputClass } from '@/shared/lib/constants'
import type { ActivityFilters as Filters, TeamUser } from '../api'
import { entityStyles } from '../entity-styles'

interface Props {
  filters: Filters
  onChange: (patch: Partial<Filters>) => void
  users: TeamUser[]
  showUserFilter: boolean
}

export function ActivityFilters({ filters, onChange, users, showUserFilter }: Props) {
  const userOptions = useMemo(
    () => [
      { value: '', label: 'All People' },
      ...users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` })),
    ],
    [users],
  )

  return (
    <div className="bg-white border border-border rounded-xl p-4 mb-6 space-y-3 flex-shrink-0">
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => onChange({ entityType: 'ALL' })}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            filters.entityType === 'ALL'
              ? 'bg-ink text-white'
              : 'bg-gray-100 text-muted hover:bg-gray-200'
          }`}
        >
          All
        </button>
        {Object.entries(entityStyles).map(([key, val]) => (
          <button
            key={key}
            onClick={() => onChange({ entityType: key })}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filters.entityType === key
                ? `${val.bg} ${val.text} ring-1 ring-current`
                : 'bg-gray-100 text-muted hover:bg-gray-200'
            }`}
          >
            {val.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {showUserFilter && (
          <SelectMenu
            value={filters.userId}
            options={userOptions}
            onChange={(userId) => onChange({ userId })}
            ariaLabel="Filter by person"
            searchable
            className="w-full sm:w-48"
          />
        )}

        <DateInput
          type="date"
          value={filters.startDate}
          onChange={(e) => onChange({ startDate: e.target.value })}
          className={`${inputClass} w-full sm:w-40`}
          placeholder="Start date"
        />
        <span className="text-muted text-sm">to</span>
        <DateInput
          type="date"
          value={filters.endDate}
          onChange={(e) => onChange({ endDate: e.target.value })}
          className={`${inputClass} w-full sm:w-40`}
          placeholder="End date"
        />
      </div>
    </div>
  )
}
