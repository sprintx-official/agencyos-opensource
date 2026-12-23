export function PdfPreviewLoading({ page = false }: { page?: boolean }) {
  if (page) {
    return (
      <div
        data-testid="pdf-page-loading"
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden bg-white p-[8%]"
      >
        <div className="space-y-5 motion-safe:animate-pulse">
          <div className="mb-10 h-7 w-2/3 rounded bg-slate-200" />
          {[0, 1, 2].map((paragraph) => (
            <div key={paragraph} className="space-y-3">
              <div className="h-3 w-full rounded bg-slate-100" />
              <div className="h-3 w-full rounded bg-slate-100" />
              <div className="h-3 w-4/5 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      data-testid="pdf-loading"
      role="status"
      aria-live="polite"
      className="flex h-full min-h-64 w-full flex-col items-center justify-center gap-4 text-white/70"
    >
      <span
        aria-hidden="true"
        className="size-8 animate-spin rounded-full border-2 border-white/15 border-t-white/80 motion-reduce:animate-none"
      />
      <span className="text-sm">Loading PDF…</span>
    </div>
  )
}
