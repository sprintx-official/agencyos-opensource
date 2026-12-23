import { useEffect, useRef } from 'react'
import type { Room } from 'livekit-client'
import { getRemoteAudioTracks } from '../lib/use-recording-room'

export function RecordingAudio({ room, mediaEpoch }: { room: Room | null; mediaEpoch: number }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !room) return

    room.startAudio().catch(() => {})

    const tracks = getRemoteAudioTracks(room)
    const elements = tracks.map((track) => {
      const el = track.attach()
      el.autoplay = true
      container.appendChild(el)
      return { track, el }
    })

    return () => {
      for (const { track, el } of elements) {
        track.detach(el)
        el.remove()
      }
    }
  }, [room, mediaEpoch])

  return <div ref={containerRef} className="hidden" aria-hidden="true" />
}
