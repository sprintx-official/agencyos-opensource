import { IncomingCallSurface } from './incoming-call-surface'
import { HuddleLobby } from './huddle-lobby'
import { HuddleWindowCard } from './huddle-window-card'
import { useHuddleWindowPresence } from '../hooks/use-huddle-window-presence'

export function HuddleDock() {
  useHuddleWindowPresence()
  return (
    <>
      <IncomingCallSurface />
      <HuddleLobby />
      <HuddleWindowCard />
    </>
  )
}
