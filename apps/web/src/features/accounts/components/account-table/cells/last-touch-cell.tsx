import type { Account, StalenessBucket } from '@agencyos/types'

function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime()
  const diffH = diffMs / (1000 * 60 * 60)
  if (diffH < 1) return `${Math.max(1, Math.round(diffH * 60))}m ago`
  if (diffH < 24) return `${Math.round(diffH)}h ago`
  const diffD = diffH / 24
  if (diffD < 30) return `${Math.round(diffD)}d ago`
  return `${Math.round(diffD / 30)}mo ago`
}

interface LastTouchCellProps {
  bucket: StalenessBucket | undefined
  lastContactDate: string | null
  lastTouchKind: Account['lastTouchKind']
}

export function LastTouchCell({ bucket, lastContactDate, lastTouchKind }: LastTouchCellProps) {
  const dotColor =
    bucket === 'fresh'
      ? 'bg-green-500'
      : bucket === 'warm'
        ? 'bg-amber-500'
        : bucket === 'stale'
          ? 'bg-red-500'
          : 'bg-gray-300'

  const label = lastContactDate ? formatRelativeTime(new Date(lastContactDate)) : null

  return (
    <div className="flex items-center gap-2">
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor} inline-block`} />
      <span className="text-[12px]">
        {label ? (
          <>
            {lastTouchKind && (
              <span className="capitalize">
                {lastTouchKind.toLowerCase().replace('_msg', '')} ·{' '}
              </span>
            )}
            {label}
          </>
        ) : (
          <span className="text-muted">never</span>
        )}
      </span>
    </div>
  )
}
