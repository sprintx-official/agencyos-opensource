import { useEffect, useRef, useState } from 'react'
import type { Track } from 'livekit-client'
import { cn, getAvatarColor, getInitials } from '@/shared/lib/utils'
import { useHuddleStore } from '../store/huddle-store'
import { getCameraTrack, getScreenTrack, getParticipant } from '../hooks/use-huddle'

function useAttachedVideo(getTrack: () => Track | null, dependency: string, enabled = true) {
  const mediaEpoch = useHuddleStore((s) => s.mediaEpoch)
  const ref = useRef<HTMLVideoElement>(null)
  const [hasVideo, setHasVideo] = useState(false)
  const getTrackRef = useRef(getTrack)
  getTrackRef.current = getTrack

  useEffect(() => {
    const el = ref.current
    if (!el) {
      setHasVideo(false)
      return
    }

    let attached: Track | null = null
    let raf = 0
    let tries = 0

    const tryAttach = () => {
      const track = getTrackRef.current()
      if (track) {
        track.attach(el)
        attached = track
        setHasVideo(true)
        return
      }
      setHasVideo(false)
      if (enabled && tries < 60) {
        tries += 1
        raf = requestAnimationFrame(tryAttach)
      }
    }

    tryAttach()

    return () => {
      if (raf) cancelAnimationFrame(raf)
      if (attached) attached.detach(el)
    }
  }, [mediaEpoch, enabled, dependency])

  return { ref, hasVideo }
}

export function ParticipantVideo({
  identity,
  name,
  className,
  avatarSize = 'w-20 h-20 text-2xl',
  camOn = true,
  fit = 'cover',
}: {
  identity: string
  name: string
  className?: string
  avatarSize?: string
  camOn?: boolean
  fit?: 'cover' | 'contain'
}) {
  const isLocal = getParticipant(identity)?.isLocal ?? false
  const { ref, hasVideo } = useAttachedVideo(() => getCameraTrack(identity), identity, camOn)

  return (
    <div className={cn('absolute inset-0 flex items-center justify-center', className)}>
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={isLocal}
        className={cn(
          'h-full w-full',
          fit === 'contain' ? 'object-contain' : 'object-cover',
          hasVideo ? 'block' : 'hidden',
          isLocal && 'scale-x-[-1]',
        )}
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

export function ScreenShareView({ identity, className }: { identity: string; className?: string }) {
  const { ref, hasVideo } = useAttachedVideo(() => getScreenTrack(identity), identity, true)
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
