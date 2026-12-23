import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { AlertCircle } from 'lucide-react'
import { useHuddle, forceDisconnect } from '../hooks/use-huddle'
import { useHuddleSocketEvents } from '../hooks/use-huddle-socket-events'
import { useHuddleStore } from '../store/huddle-store'
import { beaconLeaveHuddle } from '../api/huddle-client'
import { postHuddleWindowPresence } from '../lib/huddle-window-presence'
import { useHuddleWindowBridge } from '../hooks/use-huddle-window-bridge'
import { HuddleExpandedDock } from './huddle-expanded-dock'
import { HuddleAudio } from './huddle-audio'
import { HuddleJoining } from './huddle-joining'

export function HuddlePopout() {
  const { conversationId } = useParams<{ conversationId: string }>()
  const [params] = useSearchParams()
  const { join, active } = useHuddle()
  const setExpanded = useHuddleStore((s) => s.setExpanded)
  const joinedRef = useRef(false)
  const wasLiveRef = useRef(false)
  const [joinFailed, setJoinFailed] = useState(false)

  useHuddleSocketEvents(conversationId)
  useHuddleWindowBridge(conversationId, params.get('huddleId') ?? undefined)

  const postTerminalPresence = useCallback(
    (type: 'ENDED' | 'ENDED_BY_HOST' | 'JOIN_FAILED') => {
      postHuddleWindowPresence({
        type,
        conversationId,
        huddleId: active?.huddleId ?? params.get('huddleId') ?? undefined,
      })
    },
    [active?.huddleId, conversationId, params],
  )

  const attemptJoin = useCallback(() => {
    if (joinedRef.current || !conversationId) return
    joinedRef.current = true
    setJoinFailed(false)

    setExpanded(true)
    void join(conversationId, {
      huddleId: params.get('huddleId') || undefined,
      micEnabled: params.get('mic') === '1',
      camEnabled: params.get('cam') === '1',
      deviceIds: {
        mic: params.get('micId') || undefined,
        speaker: params.get('spkId') || undefined,
        cam: params.get('camId') || undefined,
      },
    }).then((ok) => {
      if (ok) return
      joinedRef.current = false
      setJoinFailed(true)
      postTerminalPresence('JOIN_FAILED')
    })
  }, [conversationId, join, params, postTerminalPresence, setExpanded])

  useEffect(() => {
    attemptJoin()
  }, [attemptJoin])

  useEffect(() => {
    if (active?.status === 'live') wasLiveRef.current = true
  }, [active?.status])

  useEffect(() => {
    if (wasLiveRef.current && (!active || active.status === 'ended')) {
      const endedByHost = useHuddleStore.getState().endedByHost
      postTerminalPresence(endedByHost ? 'ENDED_BY_HOST' : 'ENDED')
      window.close()
    }
  }, [active, postTerminalPresence])

  useEffect(() => {
    const onUnload = () => {
      postTerminalPresence('ENDED')
      const huddleId = useHuddleStore.getState().active?.huddleId
      if (huddleId) beaconLeaveHuddle(huddleId)
      forceDisconnect()
    }
    window.addEventListener('pagehide', onUnload)
    return () => window.removeEventListener('pagehide', onUnload)
  }, [postTerminalPresence])

  if (joinFailed) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-5 bg-[#18181b] px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500/15 text-red-300">
          <AlertCircle className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium text-white/85">Could not join huddle</p>
          <p className="max-w-sm text-xs leading-5 text-white/50">
            Check your connection or permissions, then try again.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={attemptJoin}
            className="rounded-lg bg-red-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-400"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={() => {
              postTerminalPresence('ENDED')
              window.close()
            }}
            className="rounded-lg px-4 py-2 text-xs font-medium text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white/85"
          >
            Close
          </button>
        </div>
      </div>
    )
  }

  if (!active || active.status === 'connecting') {
    return <HuddleJoining />
  }

  return (
    <div className="h-screen w-screen bg-[#18181b]">
      <HuddleExpandedDock container={document.body} />
      <HuddleAudio />
    </div>
  )
}
