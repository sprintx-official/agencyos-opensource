import { useEffect, useMemo, useRef } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { useHuddle } from './use-huddle'
import { useHuddleGhosts } from './use-huddle-ghosts'
import { getHuddleStartedAtMs } from '../lib/huddle-time'
import {
  buildHuddleWindowPresence,
  postHuddleWindowPresence,
  subscribeHuddleWindowPresence,
} from '../lib/huddle-window-presence'
import type { HuddleWindowCallState } from '../store/huddle-store'

const HEARTBEAT_MS = 3_000

export function useHuddleWindowBridge(
  conversationId: string | undefined,
  fallbackHuddleId?: string,
) {
  const { active, participants, micOn, camOn, screenOn, toggleMic, toggleCam, leave } = useHuddle()
  const ghosts = useHuddleGhosts()
  const selfId = useAuthStore((s) => s.user?.id)
  const isLive = active?.status === 'live'

  const callState = useMemo<HuddleWindowCallState>(
    () => ({
      micOn,
      camOn,
      screenOn,
      startedAt: active?.startedAt ? getHuddleStartedAtMs(active.startedAt, Date.now()) : undefined,
      people: participants
        .filter((p) => p.identity !== selfId)
        .map((p) => ({ id: p.identity, name: p.name, speaking: p.isSpeaking })),
      ringing: ghosts
        .filter((g) => g.status === 'RINGING')
        .map((g) => ({ id: g.userId, name: g.name, avatarUrl: g.avatarUrl })),
    }),
    [active?.startedAt, camOn, ghosts, micOn, participants, screenOn, selfId],
  )

  const callStateRef = useRef(callState)
  useEffect(() => {
    callStateRef.current = callState
  }, [callState])

  useEffect(() => {
    if (!conversationId || !active?.huddleId || !isLive) return
    postHuddleWindowPresence(
      buildHuddleWindowPresence(conversationId, active.huddleId, Date.now(), callState),
    )
  }, [active?.huddleId, callState, conversationId, isLive])

  useEffect(() => {
    if (!conversationId || !active?.huddleId || !isLive) return
    const timer = window.setInterval(() => {
      postHuddleWindowPresence(
        buildHuddleWindowPresence(
          conversationId,
          active.huddleId,
          Date.now(),
          callStateRef.current,
        ),
      )
    }, HEARTBEAT_MS)
    return () => window.clearInterval(timer)
  }, [active?.huddleId, conversationId, isLive])

  const actionsRef = useRef({ toggleMic, toggleCam, leave })
  useEffect(() => {
    actionsRef.current = { toggleMic, toggleCam, leave }
  }, [leave, toggleCam, toggleMic])

  useEffect(() => {
    return subscribeHuddleWindowPresence((message) => {
      if (message.type !== 'FOCUS' && message.type !== 'CONTROL') return
      if (message.conversationId !== conversationId) return
      const currentHuddleId = active?.huddleId ?? fallbackHuddleId
      if (message.huddleId && message.huddleId !== currentHuddleId) return
      if (message.type === 'FOCUS') {
        window.focus()
        return
      }
      if (message.action === 'TOGGLE_MIC') actionsRef.current.toggleMic()
      else if (message.action === 'TOGGLE_CAM') actionsRef.current.toggleCam()
      else if (message.action === 'LEAVE') void actionsRef.current.leave()
    })
  }, [active?.huddleId, conversationId, fallbackHuddleId])
}
