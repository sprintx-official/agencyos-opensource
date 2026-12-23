import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { SelectMenu } from '@/shared/components/select-menu'
import { meetingTypeOptions, platformOptions, type ClientOption } from '../types'
import type { MeetingFilters } from './meeting-filter-state'
import type { MeetingProjectOption } from './meeting-entity-options'
import { SearchableFilterSelect } from './searchable-filter-select'

interface MeetingFilterBarProps {
  filters: MeetingFilters
  clients: ClientOption[]
  projects: MeetingProjectOption[]
  showClient: boolean
  searchActive: boolean
  onChange: (filters: MeetingFilters) => void
  onClear: () => void
}

const controlClass =
  'h-9 w-full rounded-lg border border-border bg-white px-2.5 text-xs text-ink focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10'

export function MeetingFilterBar({
  filters,
  clients,
  projects,
  showClient,
  searchActive,
  onChange,
  onClear,
}: MeetingFilterBarProps) {
  const visibleProjects = filters.accountId
    ? projects.filter((project) => !project.accountId || project.accountId === filters.accountId)
    : projects
  const active = searchActive || Object.values(filters).some(Boolean)

  function patch(values: Partial<MeetingFilters>) {
    onChange({ ...filters, ...values })
  }

  function changeClient(accountId: string) {
    const project = projects.find((item) => item.id === filters.projectId)
    patch({
      accountId,
      projectId:
        project?.accountId && accountId && project.accountId !== accountId ? '' : filters.projectId,
      participantId: filters.participantId.startsWith('contact:') ? '' : filters.participantId,
    })
  }

  return (
    <div className="grid w-[min(26rem,calc(100vw-3rem))] grid-cols-2 gap-3 rounded-lg border border-border bg-white p-3 shadow-lg">
      {showClient && (
        <FilterControl label="Client" wide>
          <SearchableFilterSelect
            value={filters.accountId}
            options={clients.map((client) => ({ value: client.id, label: client.name }))}
            placeholder="All clients"
            searchPlaceholder="Search clients…"
            ariaLabel="Filter by client"
            className="w-full"
            onChange={changeClient}
          />
        </FilterControl>
      )}
      <FilterControl label="Project" wide>
        <SearchableFilterSelect
          value={filters.projectId}
          options={visibleProjects.map((project) => ({
            value: project.id,
            label: project.name,
          }))}
          placeholder="All projects"
          searchPlaceholder="Search projects…"
          ariaLabel="Filter by project"
          className="w-full"
          onChange={(projectId) => patch({ projectId })}
        />
      </FilterControl>
      <FilterControl label="Type">
        <SelectMenu
          ariaLabel="Filter by meeting type"
          value={filters.meetingType}
          onChange={(value) => patch({ meetingType: value })}
          options={[{ value: '', label: 'All types' }, ...meetingTypeOptions]}
          className="w-full"
        />
      </FilterControl>
      <FilterControl label="Platform">
        <SelectMenu
          ariaLabel="Filter by platform"
          value={filters.platform}
          onChange={(value) => patch({ platform: value })}
          options={[{ value: '', label: 'All platforms' }, ...platformOptions]}
          className="w-full"
        />
      </FilterControl>
      <FilterControl label="From">
        <DateInput
          aria-label="Filter from date"
          type="date"
          value={filters.dateFrom}
          max={filters.dateTo || undefined}
          onChange={(event) => patch({ dateFrom: event.target.value })}
          className={controlClass}
        />
      </FilterControl>
      <FilterControl label="To">
        <DateInput
          aria-label="Filter to date"
          type="date"
          value={filters.dateTo}
          min={filters.dateFrom || undefined}
          onChange={(event) => patch({ dateTo: event.target.value })}
          className={controlClass}
        />
      </FilterControl>
      {active ? (
        <button
          type="button"
          onClick={onClear}
          className="col-span-2 h-8 rounded-lg px-2.5 text-xs font-medium text-muted transition-colors hover:bg-warm hover:text-ink"
        >
          Clear filters
        </button>
      ) : null}
    </div>
  )
}

function FilterControl({
  label,
  wide,
  children,
}: {
  label: string
  wide?: boolean
  children: React.ReactNode
}) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${wide ? 'col-span-2' : ''}`}>
      <span className="text-[10px] font-medium uppercase tracking-wider text-muted">{label}</span>
      {children}
    </label>
  )
}
