import { useEffect, useRef, useState } from 'react'
import { SOURCE_DOT_COLORS } from '../types'
import { SOURCE_FILTER_GROUPS } from '../utils'
import type { CalendarView } from '../types'
import type { SourceFilterKey } from '../utils'

const SOURCE_FILTER_LABELS: Record<SourceFilterKey, string> = {
  deadline: 'Deadlines',
  meeting: 'Meetings',
  task: 'Tasks',
  interview: 'Interviews',
  reminder: 'Reminders',
}

function SourceFilterDropdown({
  sourceFilters,
  onToggleSourceFilter,
}: {
  sourceFilters: Record<SourceFilterKey, boolean>
  onToggleSourceFilter: (key: SourceFilterKey) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const keys = Object.keys(SOURCE_FILTER_GROUPS) as SourceFilterKey[]
  const activeCount = keys.filter((key) => sourceFilters[key]).length

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-2 py-1 text-xs rounded-full border transition-colors ${activeCount < keys.length ? 'border-ink/20 bg-warm text-ink' : 'border-border text-muted'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        Filters
        {activeCount < keys.length && (
          <span className="text-[10px] font-semibold bg-accent text-white rounded-full px-1.5 leading-[1.4]">
            {activeCount}
          </span>
        )}
        <svg
          className={`w-3 h-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-44 bg-white border border-border rounded-lg shadow-lg overflow-hidden py-1">
          {keys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onToggleSourceFilter(key)}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-gray-50 transition-colors"
            >
              <span
                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${sourceFilters[key] ? 'bg-accent border-accent' : 'border-gray-300'}`}
              >
                {sourceFilters[key] && (
                  <svg
                    className="w-3 h-3 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={3}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </span>
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${SOURCE_DOT_COLORS[SOURCE_FILTER_GROUPS[key][0]]}`}
              />
              <span className="flex-1 min-w-0 text-ink">{SOURCE_FILTER_LABELS[key]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

interface CalendarToolbarProps {
  view: CalendarView
  onViewChange: (v: CalendarView) => void
  viewTitle: string
  onNavigate: (delta: number) => void
  onToday: () => void
  sourceFilters: Record<SourceFilterKey, boolean>
  onToggleSourceFilter: (key: SourceFilterKey) => void
  assignedTo: 'me' | 'all'
  onToggleAssignedTo: () => void
  showCompleted: boolean
  onToggleShowCompleted: () => void
}

export function CalendarToolbar({
  view,
  onViewChange,
  viewTitle,
  onNavigate,
  onToday,
  sourceFilters,
  onToggleSourceFilter,
  assignedTo,
  onToggleAssignedTo,
  showCompleted,
  onToggleShowCompleted,
}: CalendarToolbarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
      <div className="flex items-center gap-2">
        <button
          onClick={() => onNavigate(-1)}
          className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-warm transition-colors text-muted hover:text-ink"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <button
          onClick={onToday}
          className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-warm transition-colors text-ink font-medium"
        >
          Today
        </button>
        <button
          onClick={() => onNavigate(1)}
          className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-warm transition-colors text-muted hover:text-ink"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
        <span className="text-sm font-medium text-ink ml-2">{viewTitle}</span>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <div className="hidden md:flex border border-border rounded-lg overflow-hidden">
          {(['week', 'month', 'agenda'] as CalendarView[]).map((v) => (
            <button
              key={v}
              onClick={() => onViewChange(v)}
              className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors ${view === v ? 'bg-ink text-surface' : 'text-muted hover:bg-warm'}`}
            >
              {v}
            </button>
          ))}
        </div>
        <SourceFilterDropdown
          sourceFilters={sourceFilters}
          onToggleSourceFilter={onToggleSourceFilter}
        />
        <button
          onClick={onToggleAssignedTo}
          className={`px-2 py-1 text-xs rounded-full border transition-colors ${assignedTo === 'all' ? 'border-ink/20 bg-warm text-ink' : 'border-border text-muted'}`}
        >
          {assignedTo === 'me' ? 'My calendar' : 'Everyone'}
        </button>
        <button
          onClick={onToggleShowCompleted}
          className={`px-2 py-1 text-xs rounded-full border transition-colors ${!showCompleted ? 'border-ink/20 bg-warm text-ink' : 'border-border text-muted'}`}
        >
          {showCompleted ? 'Completed shown' : 'Completed hidden'}
        </button>
      </div>
    </div>
  )
}
