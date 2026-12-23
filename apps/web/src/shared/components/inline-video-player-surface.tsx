import { MediaPlayer, MediaProvider } from '@vidstack/react'
import { DefaultVideoLayout, defaultLayoutIcons } from '@vidstack/react/player/layouts/default'
import '@vidstack/react/player/styles/default/theme.css'
import '@vidstack/react/player/styles/default/layouts/video.css'

export function InlineVideoPlayerSurface({
  src,
  title,
  onError,
}: {
  src: string
  title: string
  onError: () => void
}) {
  return (
    <MediaPlayer
      src={src}
      title={title}
      viewType="video"
      load="visible"
      preload="metadata"
      playsInline
      autoPlay={false}
      onError={onError}
      className="h-full w-full"
    >
      <MediaProvider />
      <DefaultVideoLayout
        icons={defaultLayoutIcons}
        colorScheme="dark"
        noModal
        playbackRates={[0.5, 0.75, 1, 1.25, 1.5, 2]}
      />
    </MediaPlayer>
  )
}
