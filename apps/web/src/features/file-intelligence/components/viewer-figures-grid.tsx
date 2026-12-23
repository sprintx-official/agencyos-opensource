interface Figure {
  id: string
  url: string
  page: number | null
  caption: string | null
}

export function ViewerFiguresGrid({ figures }: { figures: Figure[] }) {
  if (figures.length === 0) return null
  return (
    <section className="space-y-2">
      <h3 className="text-xs uppercase tracking-wide text-muted">Figures ({figures.length})</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {figures.map((f) => (
          <a
            key={f.id}
            href={f.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-left bg-surface border border-border rounded-lg overflow-hidden hover:border-ink/40 transition-colors"
            title={f.caption || f.id}
          >
            <img
              src={f.url}
              alt={f.caption || f.id}
              className="w-full h-32 object-contain bg-warm"
              loading="lazy"
            />
            <div className="px-2 py-1 text-xs text-muted truncate">
              {f.page != null ? `p.${f.page} · ` : ''}
              {f.caption || f.id}
            </div>
          </a>
        ))}
      </div>
    </section>
  )
}
