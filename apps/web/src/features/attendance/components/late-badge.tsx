import type { AttendanceRecordDTO } from '../types'

interface LateBadgeProps {
  record: Pick<AttendanceRecordDTO, 'expectedStart' | 'isLate' | 'lateMinutes'>
  variant?: 'pill' | 'dot'
  showOnTime?: boolean
}

function formatLateDuration(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes}m`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (minutes === 0) return `${hours}h`
  return `${hours}h ${minutes}m`
}

export function LateBadge({ record, variant = 'pill', showOnTime = false }: LateBadgeProps) {
  if (record.expectedStart == null) return null

  if (record.isLate) {
    const label = `Late by ${formatLateDuration(record.lateMinutes)}`
    if (variant === 'dot') {
      return (
        <span
          aria-label={label}
          title={label}
          className="inline-block h-1.5 w-1.5 rounded-full bg-tag-amber-text"
        />
      )
    }
    return (
      <span
        title={label}
        className="inline-flex items-center whitespace-nowrap rounded-full bg-tag-amber px-2 py-0.5 text-[11px] font-medium text-tag-amber-text"
      >
        {label}
      </span>
    )
  }

  if (!showOnTime) return null

  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-tag-green px-2 py-0.5 text-[11px] font-medium text-tag-green-text">
      On time
    </span>
  )
}
