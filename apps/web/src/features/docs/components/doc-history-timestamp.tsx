import { useId } from 'react'
import { timeAgo } from '@/shared/lib/utils'

interface DocHistoryTimestampProps {
  updatedAt: string
  onOpen?: () => void
}

export function DocHistoryTimestamp({ updatedAt, onOpen }: DocHistoryTimestampProps) {
  const tooltipId = useId()
  const label = timeAgo(updatedAt)

  if (!onOpen) return <span>{label}</span>

  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label="View page history"
        aria-describedby={tooltipId}
        onClick={onOpen}
        className="rounded-md px-1 py-0.5 -mx-1 -my-0.5 transition-colors hover:bg-black/[0.05] hover:text-ink focus-visible:bg-black/[0.05] focus-visible:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
      >
        {label}
      </button>
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#242424] px-3 py-2 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-4 after:border-transparent after:border-t-[#242424] group-hover:opacity-100 group-focus-within:opacity-100"
      >
        View page history
      </span>
    </span>
  )
}
