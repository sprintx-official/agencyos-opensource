export function PdfPreviewToolbar({
  page,
  pageCount,
  scale,
  onPageChange,
  onScaleChange,
}: {
  page: number
  pageCount: number | null
  scale: number
  onPageChange: (page: number) => void
  onScaleChange: (scale: number) => void
}) {
  return (
    <div
      role="group"
      aria-label="PDF preview controls"
      className="flex items-center gap-1 rounded-lg bg-[#353535] p-1 text-sm text-white shadow-lg"
    >
      <button
        type="button"
        onClick={() => onPageChange(Math.max(1, page - 1))}
        disabled={page === 1}
        aria-label="Previous PDF page"
        className="rounded p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
      >
        <Chevron direction="left" />
      </button>
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-label={`Page ${page} of ${pageCount ?? 'unknown'}`}
        className="min-w-14 text-center text-white/80"
      >
        {page} / {pageCount ?? '—'}
      </span>
      <button
        type="button"
        onClick={() => onPageChange(Math.min(pageCount ?? page, page + 1))}
        disabled={pageCount === null || page === pageCount}
        aria-label="Next PDF page"
        className="rounded p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
      >
        <Chevron direction="right" />
      </button>
      <span className="mx-1 h-5 w-px bg-white/15" />
      <button
        type="button"
        onClick={() => onScaleChange(Math.max(0.6, Number((scale - 0.2).toFixed(1))))}
        disabled={scale <= 0.6}
        aria-label="Zoom out"
        className="rounded p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
      >
        −
      </button>
      <span
        aria-label={`Zoom ${Math.round(scale * 100)} percent`}
        className="min-w-12 text-center text-white/80"
      >
        {Math.round(scale * 100)}%
      </span>
      <button
        type="button"
        onClick={() => onScaleChange(Math.min(2, Number((scale + 0.2).toFixed(1))))}
        disabled={scale >= 2}
        aria-label="Zoom in"
        className="rounded p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
      >
        +
      </button>
    </div>
  )
}

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d={direction === 'left' ? 'M15 19l-7-7 7-7' : 'M9 5l7 7-7 7'}
      />
    </svg>
  )
}
