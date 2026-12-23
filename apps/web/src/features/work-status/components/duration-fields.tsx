interface DurationParts {
  hours: string
  minutes: string
}

export function decimalHoursToParts(value: number): DurationParts {
  const totalMinutes = Math.max(0, Math.round(value * 60))
  return {
    hours: String(Math.floor(totalMinutes / 60)),
    minutes: String(totalMinutes % 60),
  }
}

export function durationPartsToHours(parts: DurationParts): number {
  const hours = Number(parts.hours) || 0
  const minutes = Number(parts.minutes) || 0
  return Math.round((hours + minutes / 60) * 100) / 100
}

export function formatDuration(value: number): string {
  const totalMinutes = Math.max(0, Math.round(value * 60))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (minutes === 0) return `${hours}h`
  if (hours === 0) return `${minutes}m`
  return `${hours}h ${minutes}m`
}

export function DurationFields({
  value,
  onChange,
  maxHours = 24,
}: {
  value: DurationParts
  onChange: (value: DurationParts) => void
  maxHours?: number
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="text-[11px] text-muted">
        Hours
        <input
          type="number"
          min="0"
          max={Math.ceil(maxHours)}
          step="1"
          value={value.hours}
          onChange={(e) => onChange({ ...value, hours: e.target.value })}
          className="mt-1 h-8 w-full rounded-md border border-border px-2 text-xs text-ink"
        />
      </label>
      <label className="text-[11px] text-muted">
        Minutes
        <input
          type="number"
          min="0"
          max="59"
          step="1"
          value={value.minutes}
          onChange={(e) => onChange({ ...value, minutes: e.target.value })}
          className="mt-1 h-8 w-full rounded-md border border-border px-2 text-xs text-ink"
        />
      </label>
    </div>
  )
}
