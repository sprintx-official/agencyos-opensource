import type { ReactNode } from 'react'
import { LayoutGrid, Rows3 } from 'lucide-react'
import type { EmployeeScope } from '../lib/employee-list'
import type { EmployeeView } from '../lib/employee-view-store'

const SCOPES: Array<{ value: EmployeeScope; label: string; title: string }> = [
  { value: 'current', label: 'Current', title: 'Active and on leave' },
  { value: 'former', label: 'Former', title: 'Resigned and terminated' },
  { value: 'all', label: 'All', title: 'Everyone with an HR record' },
]

function Segment({
  pressed,
  onClick,
  title,
  children,
}: {
  pressed: boolean
  onClick: () => void
  title?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
        pressed ? 'bg-ink text-white' : 'text-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

export function EmployeeListToolbar({
  search,
  onSearch,
  scope,
  onScope,
  counts,
  view,
  onView,
  shown,
  total,
}: {
  search: string
  onSearch: (value: string) => void
  scope: EmployeeScope
  onScope: (scope: EmployeeScope) => void
  counts: Record<EmployeeScope, number>
  view: EmployeeView
  onView: (view: EmployeeView) => void
  shown: number
  total: number
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Search by name, code, department or designation"
          className="w-full min-w-72 rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink sm:w-auto"
        />
        <div
          role="group"
          aria-label="Which employees"
          className="inline-flex items-center rounded-lg border border-border bg-white p-0.5"
        >
          {SCOPES.map((option) => (
            <Segment
              key={option.value}
              pressed={scope === option.value}
              title={option.title}
              onClick={() => onScope(option.value)}
            >
              {option.label} ({counts[option.value]})
            </Segment>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <p className="text-xs text-muted">
          {shown} of {total} employees
        </p>
        <div
          role="group"
          aria-label="Layout"
          className="inline-flex items-center rounded-lg border border-border bg-white p-0.5"
        >
          <Segment pressed={view === 'table'} onClick={() => onView('table')}>
            <Rows3 className="size-3.5" aria-hidden="true" />
            Table
          </Segment>
          <Segment pressed={view === 'cards'} onClick={() => onView('cards')}>
            <LayoutGrid className="size-3.5" aria-hidden="true" />
            Cards
          </Segment>
        </div>
      </div>
    </div>
  )
}
