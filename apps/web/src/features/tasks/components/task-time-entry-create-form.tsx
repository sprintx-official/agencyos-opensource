import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { AlignLeft, CalendarClock, Play } from 'lucide-react'
import { parseDurationInput, type TimeEntryDraft } from './task-time-entry-utils'

interface TaskTimeEntryCreateFormProps {
  draft: TimeEntryDraft
  isPending: boolean
  onChange: (draft: TimeEntryDraft) => void
  onSubmit: () => void
}

export function TaskTimeEntryCreateForm({
  draft,
  isPending,
  onChange,
  onSubmit,
}: TaskTimeEntryCreateFormProps) {
  return (
    <div className="border-t border-border p-3">
      <div className="flex items-center gap-2 rounded-lg border-2 border-ink bg-white p-1 shadow-[0_0_0_2px_rgba(0,0,0,0.08)]">
        <input
          value={draft.hours}
          onChange={(e) => onChange({ ...draft, hours: e.target.value })}
          placeholder="Enter time (ex: 3h 20m)"
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-ink outline-none placeholder:text-muted"
        />
        <button
          type="button"
          onClick={onSubmit}
          disabled={isPending}
          title="Save time entry"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-border"
        >
          <Play className="h-4 w-4 fill-current" />
        </button>
      </div>

      <div className="mt-3 space-y-2 px-1">
        <label className="flex items-center gap-4 text-sm text-muted">
          <CalendarClock className="h-4 w-4" />
          <DateInput
            type="date"
            value={draft.date}
            onChange={(e) => onChange({ ...draft, date: e.target.value })}
            className="min-w-0 flex-1 cursor-pointer bg-transparent text-ink outline-none"
          />
        </label>
        <label className="flex items-center gap-4 text-sm text-muted">
          <AlignLeft className="h-4 w-4" />
          <input
            value={draft.description}
            onChange={(e) => onChange({ ...draft, description: e.target.value })}
            placeholder="Notes"
            className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
          />
        </label>
      </div>

      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={onSubmit}
          disabled={isPending || !parseDurationInput(draft.hours)}
          className="cursor-pointer rounded-lg bg-ink px-4 py-1.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-border"
        >
          Save
        </button>
      </div>
    </div>
  )
}
