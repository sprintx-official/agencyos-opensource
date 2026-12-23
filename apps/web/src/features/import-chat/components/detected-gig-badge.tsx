interface DetectedGigBadgeProps {
  detectedGig: { title: string } | null
  isPromoted: boolean
}

export function DetectedGigBadge({ detectedGig, isPromoted }: DetectedGigBadgeProps) {
  if (!detectedGig) return null

  return (
    <div className="bg-white border border-border rounded-xl px-5 py-3 flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-warm flex items-center justify-center shrink-0">
        <svg
          className="w-4 h-4 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
        >
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <path d="M8 21h8M12 17v4" />
        </svg>
      </div>
      <div>
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-ink">{detectedGig.title}</p>
          {isPromoted && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">
              Promoted
            </span>
          )}
        </div>
        <p className="text-xs text-muted">Fiverr gig</p>
      </div>
    </div>
  )
}
