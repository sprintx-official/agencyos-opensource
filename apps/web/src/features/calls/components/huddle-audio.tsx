import { useEffect, useRef } from 'react'
import { useHuddleStore } from '../store/huddle-store'
import { getRemoteAudioTracks, getRoom } from '../hooks/use-huddle'

export function HuddleAudio() {
  const mediaEpoch = useHuddleStore((s) => s.mediaEpoch)
  const active = useHuddleStore((s) => s.active)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !active) return

    getRoom()
      ?.startAudio()
      .catch(() => {})

    const tracks = getRemoteAudioTracks()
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
  }, [mediaEpoch, active])

  return <div ref={containerRef} className="hidden" aria-hidden="true" />
}
