import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Spinner } from '@/shared/components/spinner'

interface CalendarRangeNavProps {
  label: string
  loading?: boolean
  showReset?: boolean
  resetLabel: string
  onPrevious: () => void
  onNext: () => void
  onReset: () => void
}

export function CalendarRangeNav({
  label,
  loading,
  showReset,
  resetLabel,
  onPrevious,
  onNext,
  onReset,
}: CalendarRangeNavProps) {
  return (
    <div className="flex items-center gap-2 py-2.5">
      <button
        type="button"
        onClick={onPrevious}
        aria-label="Previous"
        className="rounded-md p-1 text-muted transition-colors hover:bg-warm hover:text-ink"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onNext}
        aria-label="Next"
        className="rounded-md p-1 text-muted transition-colors hover:bg-warm hover:text-ink"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
      <span className="text-sm font-medium text-ink">{label}</span>
      {showReset && (
        <button
          type="button"
          onClick={onReset}
          className="rounded-md border border-border px-2 py-0.5 text-xs text-muted transition-colors hover:bg-warm hover:text-ink"
        >
          {resetLabel}
        </button>
      )}
      {loading && <Spinner />}
    </div>
  )
}
