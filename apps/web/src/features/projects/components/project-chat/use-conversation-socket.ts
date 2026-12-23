import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { useChatStore, type ChatMessage, type ChatReaction } from '@/shared/lib/chat-store'
import { playMessageSound } from '@/shared/lib/notification-sound'
import { useChatSocket } from '@/shared/lib/chat-socket-singleton'
import { resyncConversationAfterReconnect } from '@/shared/lib/chat-resync'
import { shouldApplyConversationEvent } from '@/shared/lib/conversation-event-scope'
import { useHuddleStore } from '@/features/calls/store/huddle-store'
import {
  applyRecordingStarted,
  type RecordingStartedEvent,
} from '@/features/calls/lib/huddle-recording-events'
import { forceDisconnect, muteLocalMic } from '@/features/calls'
import { useConversationSocketActions, type SimpleResult } from './use-conversation-socket-actions'

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error'

type JoinResult = SimpleResult & {
  liveHuddle?: { huddleId: string; count: number; participantIds: string[] } | null
}

export function useConversationSocket(conversationId: string | undefined) {
  const { socket, status } = useChatSocket()
  const queryClient = useQueryClient()
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected')
  const [ghaziTyping, setGhaziTyping] = useState(false)
  const userId = useAuthStore((s) => s.user?.id)
  const conversationIdRef = useRef(conversationId)
  const joinedRef = useRef<string | undefined>(undefined)
  const hasJoinedOnceRef = useRef(false)
  useEffect(() => {
    conversationIdRef.current = conversationId
  }, [conversationId])
  useEffect(() => {
    setGhaziTyping(false)
    if (!conversationId) {
      setConnectionStatus('disconnected')
      return
    }
    setConnectionStatus(status)
  }, [status, conversationId])
  useEffect(() => {
    if (!socket || !conversationId) return
    function doJoin() {
      if (!socket) return
      socket.emit('chat:join', { conversationId }, (res: JoinResult) => {
        if (!res?.ok || !conversationId) return
        if (hasJoinedOnceRef.current) {
          // Merge missed messages from the gap; refetch+replace could drop an outbox ack
          void resyncConversationAfterReconnect(conversationId)
          void queryClient.invalidateQueries({ queryKey: ['unread-threads', conversationId] })
        }
        hasJoinedOnceRef.current = true
        joinedRef.current = conversationId
        const huddleStore = useHuddleStore.getState()
        if (res.liveHuddle) {
          huddleStore.upsertLive(
            conversationId,
            res.liveHuddle.huddleId,
            res.liveHuddle.participantIds ?? [],
          )
        } else if (huddleStore.active?.conversationId !== conversationId) {
          huddleStore.removeLive(conversationId)
        }
      })
    }
    if (socket.connected) doJoin()
    socket.on('connect', doJoin)
    return () => {
      socket.off('connect', doJoin)
      const prev = joinedRef.current
      if (prev && socket.connected) {
        socket.emit('chat:leave', { conversationId: prev })
      }
      joinedRef.current = undefined
      hasJoinedOnceRef.current = false
    }
  }, [socket, conversationId, queryClient])
  useEffect(() => {
    if (!socket || !conversationId) return
    const store = useChatStore.getState
    function onMessage(msg: ChatMessage) {
      if (msg.conversationId !== conversationIdRef.current) return
      store().addMessage(msg)
      setGhaziTyping(false)
      if (msg.messageType !== 'SYSTEM' && msg.senderId !== userId) {
        playMessageSound()
        if (store().activeConversationId !== conversationIdRef.current) {
          store().incrementConversationUnread(conversationIdRef.current!)
        }
      }
    }
    function onMessageUpdated(msg: ChatMessage) {
      if (msg.conversationId !== conversationIdRef.current) return
      store().updateMessage(msg)
    }
    function isCurrentConversationEvent(data: { conversationId?: string | null }) {
      return shouldApplyConversationEvent(conversationIdRef.current, data.conversationId)
    }
    function onMessageDeleted(data: {
      conversationId?: string | null
      messageId: string
      parentMessageId?: string | null
    }) {
      if (!isCurrentConversationEvent(data)) return
      store().deleteMessage(data.messageId, data.parentMessageId)
      if (data.parentMessageId) {
        void queryClient.invalidateQueries({ queryKey: ['unread-threads', conversationId] })
      }
    }
    function onReaction(data: {
      conversationId?: string | null
      messageId: string
      parentMessageId?: string | null
      reactions: ChatReaction[]
    }) {
      if (!isCurrentConversationEvent(data)) return
      store().updateReactions(data.messageId, data.reactions)
    }
    function onThreadMessage(data: { parentMessageId: string; message: ChatMessage }) {
      if (data.message.conversationId !== conversationIdRef.current) return
      const fromOther = data.message.senderId !== userId && data.message.messageType !== 'SYSTEM'
      store().addThreadMessage(data.parentMessageId, data.message, {
        countUnread: data.message.senderId !== userId,
      })
      void queryClient.invalidateQueries({ queryKey: ['unread-threads', conversationId] })
      if (fromOther) {
        playMessageSound()
        if (store().activeConversationId !== conversationIdRef.current) {
          store().incrementConversationUnread(conversationIdRef.current!)
        }
      }
    }
    function onTyping(data: { conversationId?: string | null; userId: string }) {
      if (!isCurrentConversationEvent(data)) return
      if (data.userId !== userId) store().setTyping(data.userId)
    }
    function onGhaziTyping(data: { conversationId?: string | null; on?: boolean }) {
      if (!isCurrentConversationEvent(data)) return
      setGhaziTyping(data.on === true)
    }
    function onCallStarted(data: {
      huddle: { id: string; conversationId: string; startedById?: string }
    }) {
      const participantIds = data.huddle.startedById ? [data.huddle.startedById] : []
      useHuddleStore
        .getState()
        .upsertLive(data.huddle.conversationId, data.huddle.id, participantIds)
    }
    function onCallParticipantJoined(data: { huddleId: string; userId: string }) {
      useHuddleStore.getState().addLiveParticipant(data.huddleId, data.userId)
    }
    function onCallParticipantLeft(data: { huddleId: string; userId: string }) {
      useHuddleStore.getState().removeLiveParticipant(data.huddleId, data.userId)
    }
    function onCallEnded(data: { huddleId: string }) {
      const live = useHuddleStore.getState().liveByConversation
      const entry = Object.entries(live).find(([, v]) => v.huddleId === data.huddleId)
      if (entry) {
        useHuddleStore.getState().removeLive(entry[0])
      }
      const active = useHuddleStore.getState().active
      if (active?.huddleId === data.huddleId) {
        forceDisconnect({ endedByHost: true })
      }
    }
    function onRecordingStarted(data: RecordingStartedEvent) {
      if (useHuddleStore.getState().active?.huddleId !== data.huddleId) return
      applyRecordingStarted(data)
    }
    function onRecordingStopped(data: { huddleId: string }) {
      if (useHuddleStore.getState().active?.huddleId !== data.huddleId) return
      useHuddleStore.getState().setRecording({ status: 'processing' })
    }
    function onRecordingReady(data: { huddleId: string; meetingId: string }) {
      if (useHuddleStore.getState().active?.huddleId === data.huddleId) {
        useHuddleStore.getState().setRecording({ status: 'ready', meetingId: data.meetingId })
      }
      if (conversationId) {
        useHuddleStore.getState().setReadyMeeting(conversationId, data.meetingId)
      }
    }
    function onRecordingFailed(data: { huddleId: string }) {
      if (useHuddleStore.getState().active?.huddleId !== data.huddleId) return
      useHuddleStore.getState().setRecording({ status: 'failed' })
      toast.error('Recording failed')
    }
    function onForceMuted(data: { huddleId: string; userId: string }) {
      const localUserId = useAuthStore.getState().user?.id
      if (data.userId !== localUserId) return
      const active = useHuddleStore.getState().active
      if (active?.huddleId !== data.huddleId) return
      muteLocalMic()
      toast.warning('You were muted by an admin')
    }
    function onParticipantRemoved(data: { huddleId: string; userId: string }) {
      const localUserId = useAuthStore.getState().user?.id
      if (data.userId !== localUserId) return
      const active = useHuddleStore.getState().active
      if (active?.huddleId !== data.huddleId) return
      toast.error('You were removed from the call')
      forceDisconnect()
    }
    socket.on('chat:message', onMessage)
    socket.on('chat:message:updated', onMessageUpdated)
    socket.on('chat:message:deleted', onMessageDeleted)
    socket.on('chat:reaction', onReaction)
    socket.on('chat:thread:message', onThreadMessage)
    socket.on('chat:typing', onTyping)
    socket.on('ghazi:typing', onGhaziTyping)
    socket.on('call:started', onCallStarted)
    socket.on('call:participant_joined', onCallParticipantJoined)
    socket.on('call:participant_left', onCallParticipantLeft)
    socket.on('call:ended', onCallEnded)
    socket.on('call:recording_started', onRecordingStarted)
    socket.on('call:recording_stopped', onRecordingStopped)
    socket.on('call:recording_ready', onRecordingReady)
    socket.on('call:recording_failed', onRecordingFailed)
    socket.on('call:force_muted', onForceMuted)
    socket.on('call:participant_removed', onParticipantRemoved)
    return () => {
      socket.off('chat:message', onMessage)
      socket.off('chat:message:updated', onMessageUpdated)
      socket.off('chat:message:deleted', onMessageDeleted)
      socket.off('chat:reaction', onReaction)
      socket.off('chat:thread:message', onThreadMessage)
      socket.off('chat:typing', onTyping)
      socket.off('ghazi:typing', onGhaziTyping)
      socket.off('call:started', onCallStarted)
      socket.off('call:participant_joined', onCallParticipantJoined)
      socket.off('call:participant_left', onCallParticipantLeft)
      socket.off('call:ended', onCallEnded)
      socket.off('call:recording_started', onRecordingStarted)
      socket.off('call:recording_stopped', onRecordingStopped)
      socket.off('call:recording_ready', onRecordingReady)
      socket.off('call:recording_failed', onRecordingFailed)
      socket.off('call:force_muted', onForceMuted)
      socket.off('call:participant_removed', onParticipantRemoved)
    }
  }, [socket, conversationId, userId, queryClient])
  const actions = useConversationSocketActions(socket, conversationId)
  return {
    connectionStatus,
    ghaziTyping,
    ...actions,
  }
}
