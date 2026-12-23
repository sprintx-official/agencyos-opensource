import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useRef, useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import type { DateRangePreset, DashboardFilters } from '../types'
import { PRESETS } from './dashboard-toolbar.constants'

interface DashboardToolbarProps {
  filters: DashboardFilters
  isFetching: boolean
  updatedAt: string | undefined
  onPresetChange: (preset: DateRangePreset) => void
  onCustomRange: (from: string, to: string) => void
  onToggleIncludeExcluded: () => void
  onRefresh: () => void
}

export function DashboardToolbar({
  filters,
  isFetching,
  updatedAt,
  onPresetChange,
  onCustomRange,
  onToggleIncludeExcluded,
  onRefresh,
}: DashboardToolbarProps) {
  const isOwner = useAuthStore((s) => s.user?.role) === 'OWNER'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <DateRangeMenu
        filters={filters}
        onPresetChange={onPresetChange}
        onCustomRange={onCustomRange}
      />
      {isOwner && (
        <ExcludedToggle active={filters.includeExcluded} onToggle={onToggleIncludeExcluded} />
      )}
      <div className="flex-1" />
      <LiveIndicator isFetching={isFetching} updatedAt={updatedAt} onRefresh={onRefresh} />
    </div>
  )
}

function ExcludedToggle({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex items-center gap-2 h-9 px-3 text-sm border rounded-md transition-colors ${
        active
          ? 'bg-warm border-ink/30 text-ink'
          : 'bg-white border-border text-ink hover:border-ink/30'
      }`}
      title={
        active
          ? 'Showing accounts marked as excluded from stats'
          : 'Excluded accounts are hidden from these stats'
      }
    >
      <EyeIcon />
      <span className="font-medium">{active ? 'Showing excluded' : 'Hide excluded'}</span>
    </button>
  )
}

function EyeIcon() {
  return (
    <svg
      className="w-4 h-4 text-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function DateRangeMenu({
  filters,
  onPresetChange,
  onCustomRange,
}: {
  filters: DashboardFilters
  onPresetChange: (preset: DateRangePreset) => void
  onCustomRange: (from: string, to: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const current = PRESETS.find((p) => p.key === filters.range.preset) ?? PRESETS[4]

  useOutsideClose(ref, () => setOpen(false))

  const fromLabel = formatLabel(filters.range.from)
  const toLabel = formatLabel(filters.range.to)
  const summary = current.key === 'custom' ? `${fromLabel} – ${toLabel}` : current.label

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 h-9 px-3 text-sm bg-white border border-border rounded-md hover:border-ink/30 transition-colors"
      >
        <CalendarIcon />
        <span className="font-medium text-ink">{summary}</span>
        <span className="text-muted text-xs">
          {fromLabel} – {toLabel}
        </span>
        <ChevronDown />
      </button>
      {open && (
        <div className="absolute z-20 mt-1 left-0 w-72 bg-white border border-border rounded-lg shadow-lg p-1">
          {PRESETS.map((p) =>
            p.key === 'custom' ? (
              <CustomRangeRow
                key={p.key}
                active={filters.range.preset === 'custom'}
                from={filters.range.from}
                to={filters.range.to}
                onApply={(from, to) => {
                  onCustomRange(from, to)
                  setOpen(false)
                }}
              />
            ) : (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  onPresetChange(p.key)
                  setOpen(false)
                }}
                className={`w-full text-left px-3 py-1.5 text-sm rounded-md transition-colors ${
                  filters.range.preset === p.key
                    ? 'bg-warm text-ink font-medium'
                    : 'text-muted hover:bg-warm hover:text-ink'
                }`}
              >
                {p.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

function CustomRangeRow({
  active,
  from,
  to,
  onApply,
}: {
  active: boolean
  from: string
  to: string
  onApply: (from: string, to: string) => void
}) {
  const [localFrom, setLocalFrom] = useState(from)
  const [localTo, setLocalTo] = useState(to)
  return (
    <div className={`px-3 py-2 mt-1 border-t border-border ${active ? 'bg-warm/40' : ''}`}>
      <div className="text-[11px] uppercase tracking-wider font-medium text-muted mb-1.5">
        Custom range
      </div>
      <div className="flex items-center gap-1.5">
        <DateInput
          type="date"
          value={localFrom}
          onChange={(e) => setLocalFrom(e.target.value)}
          className="flex-1 min-w-0 h-8 px-2 text-xs bg-white border border-border rounded-md focus:outline-none focus:border-ink/40"
        />
        <span className="text-muted text-xs flex-shrink-0">→</span>
        <DateInput
          type="date"
          value={localTo}
          onChange={(e) => setLocalTo(e.target.value)}
          className="flex-1 min-w-0 h-8 px-2 text-xs bg-white border border-border rounded-md focus:outline-none focus:border-ink/40"
        />
      </div>
      <button
        type="button"
        onClick={() => onApply(localFrom, localTo)}
        className="mt-2 w-full h-8 text-xs font-medium bg-ink text-white rounded-md hover:bg-ink/90 transition-colors"
      >
        Apply
      </button>
    </div>
  )
}

function LiveIndicator({
  isFetching,
  updatedAt,
  onRefresh,
}: {
  isFetching: boolean
  updatedAt: string | undefined
  onRefresh: () => void
}) {
  const [, force] = useState(0)
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 15_000)
    return () => clearInterval(id)
  }, [])

  const ago = updatedAt ? timeAgo(new Date(updatedAt)) : '—'
  return (
    <button
      type="button"
      onClick={onRefresh}
      className="inline-flex items-center gap-2 h-9 px-3 text-xs bg-white border border-border rounded-md hover:border-ink/30 transition-colors"
      title="Refresh"
    >
      <span className="relative flex h-2 w-2">
        {isFetching && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tag-green-text/50" />
        )}
        <span className="relative inline-flex rounded-full h-2 w-2 bg-tag-green-text" />
      </span>
      <span className="text-muted">Live · {ago}</span>
    </button>
  )
}

function useOutsideClose(ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [ref, onClose])
}

function formatLabel(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function timeAgo(d: Date): string {
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000)
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ago`
}

function CalendarIcon() {
  return (
    <svg
      className="w-4 h-4 text-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  )
}

function ChevronDown() {
  return (
    <svg
      className="w-3.5 h-3.5 text-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}
