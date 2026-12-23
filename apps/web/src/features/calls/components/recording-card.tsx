import { useEffect, useState } from 'react'
import { Play, Video } from 'lucide-react'
import { toast } from 'sonner'
import { VideoPlayerModal } from '@/features/calls/components/video-player-modal'
import { getPlaybackUrl } from '../api/huddle-client'
import { formatRecordingDuration } from '../lib/recording-duration'

interface Props {
  huddleId: string
  durationSeconds?: number | null
}

function generatePoster(url: string): Promise<string | null> {
  if (!url) return Promise.resolve(null)
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.crossOrigin = 'anonymous'
    video.muted = true
    video.preload = 'metadata'
    video.src = url

    const timeoutId = setTimeout(() => fail(), 5000)

    const cleanup = () => {
      clearTimeout(timeoutId)
      video.removeAttribute('src')
      video.load()
    }

    const fail = () => {
      cleanup()
      resolve(null)
    }

    video.addEventListener('loadeddata', () => {
      try {
        video.currentTime = Math.min(0.1, video.duration || 0.1)
      } catch {
        fail()
      }
    })

    video.addEventListener('seeked', () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        const ctx = canvas.getContext('2d')
        if (!ctx || !canvas.width || !canvas.height) {
          fail()
          return
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7)
        cleanup()
        resolve(dataUrl)
      } catch {
        fail()
      }
    })

    video.addEventListener('error', fail)
  })
}

export function RecordingCard({ huddleId, durationSeconds }: Props) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null)
  const [poster, setPoster] = useState<string | null>(null)
  const durationLabel = durationSeconds == null ? null : formatRecordingDuration(durationSeconds)

  useEffect(() => {
    let cancelled = false
    void getPlaybackUrl(huddleId)
      .then(async (res) => {
        if (cancelled) return
        setPlaybackUrl(res.url)
        const generated = await generatePoster(res.url)
        if (!cancelled) setPoster(generated)
      })
      .catch(() => void 0)
    return () => {
      cancelled = true
    }
  }, [huddleId])

  async function handlePlay() {
    setLoading(true)
    try {
      const res = await getPlaybackUrl(huddleId)
      setPlaybackUrl(res.url)
      setOpen(true)
    } catch {
      toast.error('Could not load recording')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handlePlay()}
        disabled={loading}
        aria-label="Play recording"
        className="group relative my-2 block aspect-video w-full max-w-sm overflow-hidden rounded-xl border border-border bg-slate-900 text-left transition-opacity disabled:opacity-50"
      >
        {poster ? (
          <img src={poster} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950">
            <Video className="size-8 text-white/30" />
          </div>
        )}
        <div className="absolute inset-0 bg-black/20 transition-colors group-hover:bg-black/30" />
        <span className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-transform group-hover:scale-110">
          <Play className="size-6 translate-x-0.5 fill-current" />
        </span>
        <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/70 to-transparent p-3">
          <span className="text-sm font-medium text-white">Meeting recording</span>
          {durationLabel && (
            <span className="rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white">
              {durationLabel}
            </span>
          )}
        </span>
      </button>
      <VideoPlayerModal
        open={open}
        onClose={() => setOpen(false)}
        src={playbackUrl}
        poster={poster}
        title="Meeting recording"
      />
    </>
  )
}
