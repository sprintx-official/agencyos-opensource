import { useCallback } from 'react'
import { toast } from 'sonner'
import { useHuddleStore } from '../store/huddle-store'

export function useHuddleLobby() {
  const tryOpenLobby = useHuddleStore((s) => s.tryOpenLobby)
  return useCallback(
    (conversationId: string, huddleId?: string) => {
      const opened = tryOpenLobby({ conversationId, huddleId })
      if (!opened.ok) {
        toast.error(
          opened.reason === 'huddle-window'
            ? 'A huddle is already open in another window'
            : 'Already in a huddle',
        )
      }
    },
    [tryOpenLobby],
  )
}
