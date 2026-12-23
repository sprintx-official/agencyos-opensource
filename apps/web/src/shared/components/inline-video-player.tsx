import { AttachmentCard } from './attachment-card'
import { lazy, Suspense, useEffect, useState } from 'react'

const InlineVideoPlayerSurface = lazy(() =>
  import('./inline-video-player-surface').then((module) => ({
    default: module.InlineVideoPlayerSurface,
  })),
)

export function InlineVideoPlayer({
  src,
  title,
  unavailable = false,
  onDownload,
  onPreview,
}: {
  src?: string
  title: string
  unavailable?: boolean
  onDownload?: () => void
  onPreview?: () => void
}) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])

  return (
    <AttachmentCard
      title={title}
      variant="media"
      onDownload={onDownload}
      onPreview={src && !failed && !unavailable ? onPreview : undefined}
      onOpen={
        src && !failed && !unavailable
          ? () => window.open(src, '_blank', 'noopener,noreferrer')
          : undefined
      }
    >
      <div
        role="region"
        aria-label={`Video: ${title}`}
        className="aspect-video w-[480px] max-w-full overflow-hidden rounded-xl bg-black text-white"
      >
        {failed || unavailable ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center">
            <p className="text-sm text-white/70">Could not play this video.</p>
            <p className="max-w-full truncate text-xs text-white/50">{title}</p>
            {onDownload && (
              <button
                type="button"
                onClick={onDownload}
                className="rounded-lg border border-white/25 px-3 py-2 text-sm hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
              >
                Download video
              </button>
            )}
          </div>
        ) : src ? (
          <Suspense fallback={<VideoLoading />}>
            <InlineVideoPlayerSurface src={src} title={title} onError={() => setFailed(true)} />
          </Suspense>
        ) : (
          <VideoLoading />
        )}
      </div>
    </AttachmentCard>
  )
}

function VideoLoading() {
  return (
    <div
      role="status"
      className="flex h-full items-center justify-center gap-3 text-sm text-white/60"
    >
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-white/20 border-t-white/70 motion-reduce:animate-none"
      />
      Loading video…
    </div>
  )
}
