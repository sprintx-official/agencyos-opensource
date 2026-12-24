import type { ReactNode } from 'react'

interface TasksWorkspaceHeaderProps {
  embedded?: boolean
  readOnly: boolean
  search: string
  view: 'list' | 'kanban'
  filters: ReactNode
  showViewToggle?: boolean
  onSearchChange: (value: string) => void
  onClearSearch: () => void
  onViewChange: (view: 'list' | 'kanban') => void
  onCreateTask: () => void
}

export function TasksWorkspaceHeader({
  embedded,
  readOnly,
  search,
  view,
  filters,
  showViewToggle = true,
  onSearchChange,
  onClearSearch,
  onViewChange,
  onCreateTask,
}: TasksWorkspaceHeaderProps) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      {!embedded && (
        <h1
          className="text-2xl md:text-3xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Tasks
        </h1>
      )}

      <div
        role="toolbar"
        aria-label="Task workspace controls"
        className="flex w-full min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="order-2 min-w-0 lg:order-1">{filters}</div>

        <div className="order-1 flex w-full min-w-0 flex-wrap items-center gap-3 lg:order-2 lg:w-auto">
          <div className="relative min-w-[180px] flex-1 sm:flex-none">
            <svg
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted pointer-events-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="8" />
              <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search tasks..."
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-border rounded-lg bg-white outline-none focus:ring-2 focus:ring-ink/10 focus:border-ink/30 sm:w-56 transition-all placeholder:text-muted"
            />
            {search && (
              <button
                onClick={onClearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink transition-colors"
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          {showViewToggle && (
            <div className="hidden md:flex border border-border rounded-lg overflow-hidden">
              <button
                onClick={() => onViewChange('list')}
                className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                  view === 'list' ? 'bg-accent text-white' : 'bg-white text-ink hover:bg-gray-50'
                }`}
              >
                List
              </button>
              <button
                onClick={() => onViewChange('kanban')}
                className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                  view === 'kanban' ? 'bg-accent text-white' : 'bg-white text-ink hover:bg-gray-50'
                }`}
              >
                Kanban
              </button>
            </div>
          )}

          {!readOnly && (
            <button
              data-manage="tasks"
              onClick={onCreateTask}
              className="bg-accent text-white hover:bg-accent/90 rounded-lg px-4 py-2 text-sm font-medium"
            >
              Add Task
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
