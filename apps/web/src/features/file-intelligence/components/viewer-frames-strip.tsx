interface Frame {
  timestampSec: number
  url: string
}

function fmtTs(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return h > 0
    ? `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
    : `${m}:${s.toString().padStart(2, '0')}`
}

export function ViewerFramesStrip({ frames }: { frames: Frame[] }) {
  if (frames.length === 0) return null
  return (
    <section className="space-y-2">
      <h3 className="text-xs uppercase tracking-wide text-muted">Video frames ({frames.length})</h3>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {frames.map((f) => (
          <a
            key={f.timestampSec}
            href={f.url}
            target="_blank"
            rel="noreferrer"
            className="flex-none w-32 bg-surface border border-border rounded-lg overflow-hidden hover:border-ink/40 transition-colors"
          >
            <img
              src={f.url}
              alt={`Frame at ${fmtTs(f.timestampSec)}`}
              className="w-full h-20 object-cover"
              loading="lazy"
            />
            <div className="px-2 py-1 text-xs text-muted">{fmtTs(f.timestampSec)}</div>
          </a>
        ))}
      </div>
    </section>
  )
}
