interface Props {
  page: number
  totalPages: number
  total: number
  limit: number
  count: number
  onPageChange: (page: number) => void
}

function pageNumbers(current: number, total: number): (number | '...')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const out: (number | '...')[] = [1]
  if (current > 3) out.push('...')
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) out.push(i)
  if (current < total - 2) out.push('...')
  out.push(total)
  return out
}

export function MeetingsPagination({ page, totalPages, total, limit, count, onPageChange }: Props) {
  if (count === 0) return null
  const start = (page - 1) * limit + 1
  const pages = pageNumbers(page, totalPages)
  return (
    <div className="flex items-center justify-between flex-wrap gap-2 px-1 pt-1">
      <span className="text-xs text-muted">
        {total === 0 ? 'No meetings' : `${start}–${start + count - 1} of ${total}`}
      </span>
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="text-xs px-2 py-1 rounded disabled:text-muted/40 hover:bg-warm"
          >
            ← Prev
          </button>
          {pages.map((p, i) =>
            p === '...' ? (
              <span key={`e${i}`} className="text-xs text-muted px-1">
                …
              </span>
            ) : (
              <button
                key={p}
                onClick={() => onPageChange(p as number)}
                className={`text-xs px-2 py-1 rounded ${
                  p === page ? 'bg-ink text-surface' : 'border border-border hover:bg-warm'
                }`}
              >
                {p}
              </button>
            ),
          )}
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="text-xs px-2 py-1 rounded disabled:text-muted/40 hover:bg-warm"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  )
}
