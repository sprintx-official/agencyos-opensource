import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  getPresetDateRange,
  type AnalyticsDateRange,
  type AnalyticsRangePreset,
} from '../sales-channel-analytics'

interface AnalyticsDateRangeControlProps {
  range: AnalyticsDateRange
  onChange: (range: AnalyticsDateRange) => void
}

const PRESETS: Array<{ preset: AnalyticsRangePreset; label: string }> = [
  { preset: '7d', label: 'Last 7d' },
  { preset: '30d', label: 'Last 30d' },
  { preset: '90d', label: 'Last 90d' },
  { preset: 'all', label: 'All time' },
  { preset: 'custom', label: 'Custom' },
]

export function AnalyticsDateRangeControl({ range, onChange }: AnalyticsDateRangeControlProps) {
  const [editingCustom, setEditingCustom] = useState(false)
  const [draftStart, setDraftStart] = useState(range.startDate)
  const [draftEnd, setDraftEnd] = useState(range.endDate)
  const showCustom = editingCustom || range.preset === 'custom'

  function selectPreset(preset: AnalyticsRangePreset) {
    if (preset === 'custom') {
      const fallback = getPresetDateRange('30d')
      setDraftStart(range.startDate || fallback.startDate)
      setDraftEnd(range.endDate || fallback.endDate)
      setEditingCustom(true)
      return
    }

    setEditingCustom(false)
    onChange(preset === 'all' ? { preset, startDate: '', endDate: '' } : getPresetDateRange(preset))
  }

  function applyCustomRange() {
    if (!draftStart || !draftEnd || draftStart > draftEnd) {
      toast.error('Select a valid date range')
      return
    }

    onChange({ preset: 'custom', startDate: draftStart, endDate: draftEnd })
    setEditingCustom(false)
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map(({ preset, label }) => {
          const active = range.preset === preset || (preset === 'custom' && editingCustom)
          return (
            <button
              key={preset}
              type="button"
              onClick={() => selectPreset(preset)}
              className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                active
                  ? 'border-ink bg-ink text-white'
                  : 'border-border text-muted hover:text-ink hover:bg-warm'
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>
      {showCustom ? (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-white p-3">
          <label className="min-w-40 flex-1 text-[11px] font-medium uppercase tracking-wider text-muted">
            From
            <DateInput
              type="date"
              value={draftStart}
              onChange={(event) => setDraftStart(event.target.value)}
              className="mt-1 block h-9 w-full rounded-md border border-border bg-white px-2 text-sm font-normal normal-case tracking-normal text-ink focus:border-ink/40 focus:outline-none"
            />
          </label>
          <label className="min-w-40 flex-1 text-[11px] font-medium uppercase tracking-wider text-muted">
            To
            <DateInput
              type="date"
              value={draftEnd}
              onChange={(event) => setDraftEnd(event.target.value)}
              className="mt-1 block h-9 w-full rounded-md border border-border bg-white px-2 text-sm font-normal normal-case tracking-normal text-ink focus:border-ink/40 focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={applyCustomRange}
            className="h-9 rounded-md bg-ink px-4 text-sm font-medium text-white transition-colors hover:bg-ink/90"
          >
            Apply
          </button>
        </div>
      ) : null}
    </div>
  )
}
