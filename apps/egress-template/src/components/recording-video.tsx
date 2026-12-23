import { useEffect, useRef, useState } from 'react'
import type { Room, Track } from 'livekit-client'
import { cn, getAvatarColor, getInitials } from '../lib/utils'

function useAttachedVideo(
  getTrack: () => Track | null,
  dependency: string,
  mediaEpoch: number,
  enabled = true,
) {
  const ref = useRef<HTMLVideoElement>(null)
  const [hasVideo, setHasVideo] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) {
      setHasVideo(false)
      return
    }

    let attached: Track | null = null
    let timer = 0
    let tries = 0

    const tryAttach = () => {
      const track = getTrack()
      if (track) {
        track.attach(el)
        attached = track
        setHasVideo(true)
        return
      }
      setHasVideo(false)
      if (enabled && tries < 20) {
        tries += 1
        timer = setTimeout(tryAttach, 100) as unknown as number
      }
    }

    tryAttach()

    return () => {
      if (timer) clearTimeout(timer)
      if (attached) attached.detach(el)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaEpoch, enabled, dependency])

  return { ref, hasVideo }
}

export function ParticipantVideo({
  room,
  identity,
  name,
  mediaEpoch,
  camOn,
  getTrack,
  avatarSize = 'w-20 h-20 text-2xl',
  className,
}: {
  room: Room | null
  identity: string
  name: string
  mediaEpoch: number
  camOn: boolean
  getTrack: (room: Room | null, identity: string) => Track | null
  avatarSize?: string
  className?: string
}) {
  const { ref, hasVideo } = useAttachedVideo(
    () => getTrack(room, identity),
    identity,
    mediaEpoch,
    camOn,
  )

  return (
    <div className={cn('absolute inset-0 flex items-center justify-center', className)}>
      <video
        ref={ref}
        autoPlay
        playsInline
        muted
        className={cn('h-full w-full object-cover', hasVideo ? 'block' : 'hidden')}
      />
      {!hasVideo && (
        <div className="flex items-center justify-center rounded-full p-2 ring-1 ring-white/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div
            className={cn(
              'flex items-center justify-center rounded-full font-semibold select-none',
              avatarSize,
              getAvatarColor(name),
            )}
          >
            {getInitials(name)}
          </div>
        </div>
      )}
    </div>
  )
}

export function ScreenShareView({
  room,
  identity,
  mediaEpoch,
  getTrack,
  className,
}: {
  room: Room | null
  identity: string
  mediaEpoch: number
  getTrack: (room: Room | null, identity: string) => Track | null
  className?: string
}) {
  const { ref, hasVideo } = useAttachedVideo(() => getTrack(room, identity), identity, mediaEpoch)
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={cn(
        'h-full w-full object-contain bg-black',
        hasVideo ? 'block' : 'hidden',
        className,
      )}
    />
  )
}
