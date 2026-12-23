import type { PaginationInfo } from '../hooks/use-accounts-query'

interface PaginationProps {
  pagination: PaginationInfo
  onPageChange: (page: number) => void
}

export function Pagination({ pagination, onPageChange }: PaginationProps) {
  const { page, totalPages, limit } = pagination
  if (totalPages <= 1) return null

  const pages = buildPageNumbers(page, totalPages)

  return (
    <div className="flex items-center justify-between px-5 py-3 border-t border-border bg-surface">
      <span className="text-[11px] text-muted">{limit} per page</span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="text-[11px] px-2 py-1 rounded disabled:text-muted/40"
        >
          ← Prev
        </button>
        {pages.map((p, i) =>
          p === '...' ? (
            <span key={`ellipsis-${i}`} className="text-[11px] text-muted px-1">
              ...
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange(p as number)}
              className={`text-[11px] px-2 py-1 rounded ${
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
          className="text-[11px] px-2 py-1 rounded disabled:text-muted/40"
        >
          Next →
        </button>
      </div>
    </div>
  )
}

function buildPageNumbers(current: number, total: number): (number | '...')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages: (number | '...')[] = [1]
  if (current > 3) pages.push('...')
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
    pages.push(i)
  }
  if (current < total - 2) pages.push('...')
  pages.push(total)
  return pages
}
