import { useEffect } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { useChatSocket } from '@/shared/lib/chat-socket-singleton'
import { applyRecordingStarted, type RecordingStartedEvent } from '../lib/huddle-recording-events'
import { useHuddleStore } from '../store/huddle-store'
import { forceDisconnect, muteLocalMic } from './use-huddle'

export function useHuddleSocketEvents(conversationId: string | null | undefined) {
  const { socket } = useChatSocket()

  useEffect(() => {
    if (!socket || !conversationId) return

    const isActive = (huddleId: string) => useHuddleStore.getState().active?.huddleId === huddleId
    const isMe = (userId: string) => userId === useAuthStore.getState().user?.id

    function doJoin() {
      socket?.emit('chat:join', { conversationId })
    }

    if (socket.connected) doJoin()
    socket.on('connect', doJoin)

    function onCallEnded(data: { huddleId: string }) {
      if (!isActive(data.huddleId)) return
      const live = useHuddleStore.getState().liveByConversation
      const entry = Object.entries(live).find(([, v]) => v.huddleId === data.huddleId)
      if (entry) useHuddleStore.getState().removeLive(entry[0])
      forceDisconnect({ endedByHost: true })
    }

    function onRecordingStarted(data: RecordingStartedEvent) {
      if (isActive(data.huddleId)) applyRecordingStarted(data)
    }

    function onRecordingStopped(data: { huddleId: string }) {
      if (isActive(data.huddleId)) useHuddleStore.getState().setRecording({ status: 'processing' })
    }

    function onRecordingReady(data: { huddleId: string; meetingId: string }) {
      const state = useHuddleStore.getState()
      if (isActive(data.huddleId))
        state.setRecording({ status: 'ready', meetingId: data.meetingId })
      state.setReadyMeeting(conversationId as string, data.meetingId)
    }

    function onRecordingFailed(data: { huddleId: string }) {
      if (!isActive(data.huddleId)) return
      useHuddleStore.getState().setRecording({ status: 'failed' })
      toast.error('Recording failed')
    }

    function onForceMuted(data: { huddleId: string; userId: string }) {
      if (!isActive(data.huddleId) || !isMe(data.userId)) return
      muteLocalMic()
      toast.warning('You were muted by an admin')
    }

    function onParticipantRemoved(data: { huddleId: string; userId: string }) {
      if (!isActive(data.huddleId) || !isMe(data.userId)) return
      toast.error('You were removed from the call')
      forceDisconnect()
    }

    socket.on('call:ended', onCallEnded)
    socket.on('call:recording_started', onRecordingStarted)
    socket.on('call:recording_stopped', onRecordingStopped)
    socket.on('call:recording_ready', onRecordingReady)
    socket.on('call:recording_failed', onRecordingFailed)
    socket.on('call:force_muted', onForceMuted)
    socket.on('call:participant_removed', onParticipantRemoved)

    return () => {
      socket.off('connect', doJoin)
      if (socket.connected) socket.emit('chat:leave', { conversationId })
      socket.off('call:ended', onCallEnded)
      socket.off('call:recording_started', onRecordingStarted)
      socket.off('call:recording_stopped', onRecordingStopped)
      socket.off('call:recording_ready', onRecordingReady)
      socket.off('call:recording_failed', onRecordingFailed)
      socket.off('call:force_muted', onForceMuted)
      socket.off('call:participant_removed', onParticipantRemoved)
    }
  }, [socket, conversationId])
}
