import { useLocation } from 'react-router'
import { shouldMountActiveHuddleEvents } from '../lib/active-huddle-events'
import { useHuddleStore } from '../store/huddle-store'
import { useHuddleSocketEvents } from './use-huddle-socket-events'

export function useActiveHuddleCallEvents(options: { disabled?: boolean } = {}) {
  const { pathname } = useLocation()
  const activeConversationId = useHuddleStore((s) => s.active?.conversationId ?? null)
  const shouldMount =
    !options.disabled && shouldMountActiveHuddleEvents({ activeConversationId, pathname })

  useHuddleSocketEvents(shouldMount ? activeConversationId : null)
}
