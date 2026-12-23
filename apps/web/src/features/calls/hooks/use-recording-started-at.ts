import { useEffect, useState } from 'react'
import { useHuddleStore } from '../store/huddle-store'

export function useRecordingStartedAt(): number | null {
  const status = useHuddleStore((s) => s.recording.status)
  const startedAt = useHuddleStore((s) => s.recording.startedAt)
  const serverStartedAt = typeof startedAt === 'number' ? startedAt : null
  // Never fall back to the huddle's start: a scheduled huddle exists from its ring time, so the
  // timer would count from before anyone joined. Recording starts with the first participant.
  const [observedAt, setObservedAt] = useState<number | null>(null)

  useEffect(() => {
    if (status !== 'recording') {
      setObservedAt(null)
      return
    }
    if (serverStartedAt !== null) {
      setObservedAt(serverStartedAt)
      return
    }
    setObservedAt((current) => current ?? Date.now())
  }, [status, serverStartedAt])

  if (status !== 'recording') return null
  return serverStartedAt ?? observedAt
}
