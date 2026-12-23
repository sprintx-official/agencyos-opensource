import { useQuery } from '@tanstack/react-query'
import { fetchExtractionContent } from '../api'
import { ExtractionMarkdown } from './extraction-markdown'
import { ViewerFiguresGrid } from './viewer-figures-grid'
import { ViewerFramesStrip } from './viewer-frames-strip'

export function ViewerContentTab({
  attachmentId,
  mimeType,
}: {
  attachmentId: string
  mimeType: string
}) {
  const q = useQuery({
    queryKey: ['extraction-content', attachmentId],
    queryFn: () => fetchExtractionContent(attachmentId),
    refetchInterval: (qi) => {
      const s = qi.state.data?.status
      return s === 'PENDING' || s === 'PROCESSING' ? 5000 : false
    },
  })

  if (q.isLoading) return <div className="text-muted text-sm">Loading…</div>
  if (q.isError || !q.data) return <div className="text-muted text-sm">Failed to load content.</div>

  const c = q.data
  const isImage = mimeType.startsWith('image/')

  if (c.status !== 'EXTRACTED') {
    return (
      <div className="space-y-3">
        <StatusBlock status={c.status} errorCode={c.errorCode} errorMessage={c.errorMessage} />
        {c.originalUrl && (
          <a
            href={c.originalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center text-sm text-accent hover:underline"
          >
            Download original →
          </a>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Meta
        extractor={c.extractor}
        detectedLang={c.detectedLang}
        wordCount={c.wordCount}
        pages={c.pages}
        durationSec={c.durationSec}
      />

      {isImage && c.originalUrl && (
        <img
          src={c.originalUrl}
          alt="Original"
          className="max-w-full rounded-lg border border-border"
        />
      )}

      {c.markdownTooLarge && (
        <div className="text-sm text-muted bg-warm border border-border rounded p-3">
          Extracted markdown is larger than the inline preview limit.{' '}
          {c.originalUrl && (
            <a href={c.originalUrl} target="_blank" rel="noreferrer" className="text-accent">
              Open original
            </a>
          )}
        </div>
      )}

      {c.markdown && (
        <article className="text-ink">
          <ExtractionMarkdown source={c.markdown} />
        </article>
      )}

      {c.transcript && c.transcript !== c.markdown && (
        <section className="space-y-2">
          <h3 className="text-xs uppercase tracking-wide text-muted">Transcript</h3>
          <pre className="whitespace-pre-wrap text-sm font-mono bg-surface border border-border rounded p-3 max-h-[40vh] overflow-auto">
            {c.transcript}
          </pre>
        </section>
      )}

      <ViewerFramesStrip frames={c.frames} />
      <ViewerFiguresGrid figures={c.figures} />

      {!c.markdown &&
        !c.transcript &&
        c.figures.length === 0 &&
        c.frames.length === 0 &&
        !isImage && (
          <div className="text-sm text-muted">
            No textual content was extracted from this file.
            {c.originalUrl && (
              <>
                {' '}
                <a href={c.originalUrl} target="_blank" rel="noreferrer" className="text-accent">
                  Open original
                </a>
              </>
            )}
          </div>
        )}
    </div>
  )
}

function StatusBlock({
  status,
  errorCode,
  errorMessage,
}: {
  status: string
  errorCode: string | null
  errorMessage: string | null
}) {
  return (
    <div className="text-sm">
      <div className="text-muted">
        Status: <strong className="text-ink">{status}</strong>
      </div>
      {errorCode && <div className="mt-1 text-tag-red-text">Error: {errorCode}</div>}
      {errorMessage && (
        <p className="mt-1 text-muted text-xs whitespace-pre-wrap">{errorMessage}</p>
      )}
    </div>
  )
}

function Meta({
  extractor,
  detectedLang,
  wordCount,
  pages,
  durationSec,
}: {
  extractor: string | null
  detectedLang: string | null
  wordCount: number | null
  pages: number | null
  durationSec: number | null
}) {
  const parts: string[] = []
  if (extractor) parts.push(extractor)
  if (detectedLang) parts.push(detectedLang)
  if (pages != null) parts.push(`${pages} pages`)
  if (durationSec != null) parts.push(`${Math.round(durationSec)}s`)
  if (wordCount != null) parts.push(`${wordCount} words`)
  if (parts.length === 0) return null
  return <div className="text-xs text-muted">{parts.join(' · ')}</div>
}
