import { useEffect } from 'react'
import { toast } from 'sonner'
import { useHuddleStore } from '../store/huddle-store'
import {
  applyHuddleWindowPresenceMessage,
  HUDDLE_WINDOW_STALE_MS,
  subscribeHuddleWindowPresence,
} from '../lib/huddle-window-presence'

export function useHuddleWindowPresence() {
  const setHuddleWindow = useHuddleStore((s) => s.setHuddleWindow)
  const setEndedByHost = useHuddleStore((s) => s.setEndedByHost)
  const expireStaleHuddleWindow = useHuddleStore((s) => s.expireStaleHuddleWindow)

  useEffect(() => {
    return subscribeHuddleWindowPresence((message) => {
      const wasHostEnded = message.type === 'ENDED_BY_HOST'
      applyHuddleWindowPresenceMessage(message, {
        getHuddleWindow: () => useHuddleStore.getState().huddleWindow,
        setHuddleWindow,
        setEndedByHost,
      })
      if (wasHostEnded) toast('The host ended the huddle')
    })
  }, [setEndedByHost, setHuddleWindow])

  useEffect(() => {
    const timer = window.setInterval(() => {
      expireStaleHuddleWindow(Date.now(), HUDDLE_WINDOW_STALE_MS)
    }, 2_000)
    return () => window.clearInterval(timer)
  }, [expireStaleHuddleWindow])
}
