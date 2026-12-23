import { SelectMenu } from '@/shared/components/select-menu'

type JobType = 'All' | 'Fixed' | 'Hourly'

const JOB_TYPE_OPTIONS: { value: JobType; label: string }[] = [
  { value: 'All', label: 'All types' },
  { value: 'Fixed', label: 'Fixed' },
  { value: 'Hourly', label: 'Hourly' },
]

interface OpportunityInboxFiltersProps {
  search: string
  setSearch: (v: string) => void
  category: string
  setCategory: (v: string) => void
  skills: string
  setSkills: (v: string) => void
  minBudget: string
  setMinBudget: (v: string) => void
  maxBudget: string
  setMaxBudget: (v: string) => void
  jobType: JobType
  setJobType: (v: JobType) => void
  setPage: (page: number) => void
  total: number
  hasFilters: boolean
  onReset: () => void
}

const inputCls =
  'px-3 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10 text-ink'

export function OpportunityInboxFilters(props: OpportunityInboxFiltersProps) {
  const {
    search,
    setSearch,
    category,
    setCategory,
    skills,
    setSkills,
    minBudget,
    setMinBudget,
    maxBudget,
    setMaxBudget,
    jobType,
    setJobType,
    setPage,
    total,
    hasFilters,
    onReset,
  } = props

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <svg
          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted pointer-events-none"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>
        <input
          type="text"
          placeholder="Search inbox..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${inputCls} pl-8 w-48`}
        />
      </div>

      <input
        type="text"
        placeholder="Category..."
        value={category}
        onChange={(e) => {
          setCategory(e.target.value)
          setPage(1)
        }}
        className={`${inputCls} w-36`}
      />

      <input
        type="text"
        placeholder="Skills..."
        value={skills}
        onChange={(e) => {
          setSkills(e.target.value)
          setPage(1)
        }}
        className={`${inputCls} w-36`}
      />

      <input
        type="number"
        placeholder="Min $"
        value={minBudget}
        min={0}
        onChange={(e) => {
          setMinBudget(e.target.value)
          setPage(1)
        }}
        className={`${inputCls} w-20`}
      />
      <input
        type="number"
        placeholder="Max $"
        value={maxBudget}
        min={0}
        onChange={(e) => {
          setMaxBudget(e.target.value)
          setPage(1)
        }}
        className={`${inputCls} w-20`}
      />

      <SelectMenu
        value={jobType}
        options={JOB_TYPE_OPTIONS}
        onChange={(v) => {
          setJobType(v)
          setPage(1)
        }}
        ariaLabel="Job type"
        className="w-28"
      />

      {hasFilters && (
        <button
          onClick={onReset}
          className="text-xs text-muted hover:text-ink px-2 py-1 rounded hover:bg-warm transition-colors"
        >
          Reset
        </button>
      )}

      <div className="ml-auto flex items-center gap-3">
        <span className="text-xs text-muted">
          {total} item{total !== 1 ? 's' : ''} in inbox
        </span>
      </div>
    </div>
  )
}
