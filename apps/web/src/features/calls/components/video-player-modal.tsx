import { X } from 'lucide-react'
import { MediaPlayer, MediaProvider } from '@vidstack/react'
import { DefaultVideoLayout, defaultLayoutIcons } from '@vidstack/react/player/layouts/default'
import '@vidstack/react/player/styles/default/theme.css'
import '@vidstack/react/player/styles/default/layouts/video.css'
import { Modal } from '@/shared/components/modal'

interface VideoPlayerModalProps {
  open: boolean
  onClose: () => void
  src: string | null
  poster?: string | null
  title?: string
}

export function VideoPlayerModal({ open, onClose, src, poster, title }: VideoPlayerModalProps) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className="relative mx-4 w-full max-w-4xl sm:mx-0 modal-panel">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute -top-10 right-0 flex size-8 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70 sm:-right-2 sm:-top-10"
        >
          <X className="size-4" />
        </button>
        <div className="aspect-video w-full overflow-hidden rounded-xl bg-black shadow-2xl">
          {src ? (
            <MediaPlayer
              src={src}
              poster={poster ?? undefined}
              title={title}
              viewType="video"
              autoPlay
              className="h-full w-full"
            >
              <MediaProvider />
              <DefaultVideoLayout icons={defaultLayoutIcons} />
            </MediaPlayer>
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <div className="size-6 animate-spin rounded-full border-2 border-white/20 border-t-white" />
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
