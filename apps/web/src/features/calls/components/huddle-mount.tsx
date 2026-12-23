import { useLocation } from 'react-router'
import { ProtectedRoute } from '@/app-route-guards'
import { HuddleDock } from './huddle-dock'
import { HuddleAudio } from './huddle-audio'
import { HuddlePopout } from './huddle-popout'
import { useActiveHuddleCallEvents } from '../hooks/use-active-huddle-call-events'
import { useVideoBackgroundPreference } from '../hooks/use-video-background-preference'

export function HuddleMount() {
  const { pathname } = useLocation()
  useVideoBackgroundPreference()
  useActiveHuddleCallEvents({ disabled: pathname.startsWith('/calls/window/') })
  if (pathname.startsWith('/calls/window/')) return null
  return (
    <>
      <HuddleDock />
      <HuddleAudio />
    </>
  )
}

export function HuddleWindowRoute() {
  useVideoBackgroundPreference()
  return (
    <ProtectedRoute>
      <HuddlePopout />
    </ProtectedRoute>
  )
}
