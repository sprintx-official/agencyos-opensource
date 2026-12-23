import { createElement, type ReactNode } from 'react'
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { io } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type {
  CallIncomingEvent,
  CallIncomingCancelledEvent,
  CallDeclinedEvent,
} from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { SOCKET_URL } from '@/shared/lib/api'
import { useChatStore } from '@/shared/lib/chat-store'
import { useHuddleStore } from '@/features/calls/store/huddle-store'
import {
  beginIncomingRing,
  cancelIncomingRing,
  dismissIncomingRing,
  isIncomingDismissed,
  silenceIncomingRing,
} from '@/features/calls/lib/call-ring'
import { findJoinableIncomingCall } from '@/features/calls/lib/incoming-call-validation'
import { UserAvatar } from '@/shared/components/user-avatar'
import { getIncomingHuddles, declineHuddle } from '@/features/calls/api/huddle-client'
import {
  closeByTag as closeBrowserNotificationByTag,
  fire as fireBrowserNotification,
  NOTIFICATION_CLICK_EVENT,
  type BrowserNotificationPayload,
} from '@/shared/lib/browser-notification'
import { refreshMeetingQueriesFromNotification } from '@/shared/lib/meeting-notification-refresh'
import {
  applyConversationUnreadFromNotification,
  shouldIncrementBellUnread,
} from '@/shared/lib/notification-unread'
import { getPermission } from '@/shared/lib/notification-permission'
import { subscribeToPush } from '@/shared/lib/push-subscription'
import { deepLinkFrom } from '@/shared/lib/deep-link'

const RING_DURATION_MS = 45_000

// Mount once at the app shell; chat events are handled by useConversationSocket
export function useNotificationsSocket() {
  const accessToken = useAuthStore((s) => s.accessToken)
  const userId = useAuthStore((s) => s.user?.id)
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!accessToken || !userId || getPermission() !== 'granted') return
    void subscribeToPush()
  }, [accessToken, userId])

  useEffect(() => {
    if (!accessToken || !userId) return

    const socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    })

    socket.on('notification:new', (data?: Record<string, unknown>) => {
      const store = useChatStore.getState()
      if (shouldIncrementBellUnread(data)) store.incrementUnread()
      applyConversationUnreadFromNotification(data)
      const projectId = typeof data?.projectId === 'string' ? data.projectId : null
      if (projectId) store.incrementProjectUnread(projectId)
      const payload = data ? coercePayload(data) : null
      if (payload) refreshMeetingQueriesFromNotification(queryClient, payload)
      void queryClient.invalidateQueries({ queryKey: ['notifications'] })
      if (payload?.type === 'CALENDAR_REMINDER') {
        const destination = deepLinkFrom(payload)
        toast(payload.title ?? 'Reminder', {
          description: payload.body,
          duration: 10_000,
          action: {
            label: payload.conversationId ? 'Open message' : 'Open Calendar',
            onClick: () => navigate(destination),
          },
        })
      }
      if (payload && (payload.title || payload.body)) fireBrowserNotification(payload)
    })

    const refreshConversationQueries = () => {
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
    }

    socket.on('conversation:updated', refreshConversationQueries)

    const showIncomingCall = (data: CallIncomingEvent) => {
      const isScheduledMeeting = Boolean(data.meetingId)
      if (data.startedBy.id === userId && !isScheduledMeeting) return
      if (isIncomingDismissed(data.huddleId)) return
      const huddleState = useHuddleStore.getState()
      if (huddleState.active?.conversationId === data.conversationId) {
        huddleState.removeIncomingCall(data.huddleId)
        return
      }
      if (huddleState.windowConversationId === data.conversationId) {
        huddleState.removeIncomingCall(data.huddleId)
        return
      }

      const busy = !!huddleState.active || !!huddleState.windowConversationId
      huddleState.upsertIncomingCall(data)

      const title = isScheduledMeeting
        ? data.conversationName
        : `${data.startedBy.name} started a huddle`
      const body = isScheduledMeeting
        ? 'Someone is waiting in the lobby. Join...'
        : `in ${data.conversationName}`
      const toastId = `incoming-call:${data.huddleId}`
      const avatar: ReactNode = createElement(UserAvatar, {
        name: data.startedBy.name,
        src: data.startedBy.avatarUrl,
        size: 'md',
      })

      if (!busy) {
        beginIncomingRing(data.huddleId, () => {
          useHuddleStore.getState().removeIncomingCall(data.huddleId)
          toast(isScheduledMeeting ? 'Missed scheduled huddle' : 'Missed huddle', {
            id: toastId,
            icon: avatar,
            description: body,
            duration: 8_000,
          })
        })
      } else {
        window.setTimeout(() => {
          useHuddleStore.getState().removeIncomingCall(data.huddleId)
          closeBrowserNotificationByTag(toastId)
        }, RING_DURATION_MS)
      }

      toast(title, {
        id: toastId,
        icon: avatar,
        description: body,
        duration: busy ? 10_000 : RING_DURATION_MS,
        onDismiss: () => silenceIncomingRing(data.huddleId),
        action: {
          label: 'Join',
          onClick: () => {
            const current = useHuddleStore.getState()
            const opened = current.tryAcceptIncomingCall({
              conversationId: data.conversationId,
              huddleId: data.huddleId,
            })
            if (!opened.ok) {
              toast.warning(
                opened.reason === 'huddle-window'
                  ? 'A huddle is already open in another window'
                  : 'Leave your current huddle before joining another',
              )
              return
            }
            dismissIncomingRing(data.huddleId)
            toast.dismiss(toastId)
            closeBrowserNotificationByTag(toastId)
          },
        },
        cancel: {
          label: isScheduledMeeting ? 'Message' : 'Decline',
          onClick: () => {
            dismissIncomingRing(data.huddleId)
            closeBrowserNotificationByTag(toastId)
            if (isScheduledMeeting) {
              useHuddleStore.getState().removeIncomingCall(data.huddleId)
              navigate(`/conversations/${data.conversationId}`)
              return
            }
            const removed = useHuddleStore.getState().removeIncomingCall(data.huddleId)
            void declineHuddle(data.huddleId).catch(() => {
              cancelIncomingRing(data.huddleId)
              if (removed) {
                useHuddleStore.getState().upsertIncomingCall(removed, removed.receivedAt)
              }
              toast.error('Could not decline huddle')
            })
          },
        },
      })

      fireBrowserNotification({
        type: 'CALL_INCOMING',
        title,
        body,
        tag: toastId,
        projectId: data.projectId,
        conversationId: data.conversationId,
        huddleId: data.huddleId,
        meetingId: data.meetingId ?? undefined,
      })
    }

    socket.on('call:incoming', showIncomingCall)

    socket.on('connect', () => {
      refreshConversationQueries()
      void reconcileIncomingCalls(showIncomingCall)
    })

    socket.on('call:incoming:cancelled', (data: CallIncomingCancelledEvent) => {
      const toastId = `incoming-call:${data.huddleId}`
      cancelIncomingRing(data.huddleId)
      toast.dismiss(toastId)
      closeBrowserNotificationByTag(toastId)
      useHuddleStore.getState().removeIncomingCall(data.huddleId)
    })

    socket.on('call:declined', (data: CallDeclinedEvent) => {
      toast(`${data.userName} declined`, { duration: 4_000 })
    })

    return () => {
      socket.disconnect()
    }
  }, [accessToken, userId, queryClient, navigate])

  useEffect(() => {
    const handler = (evt: Event) => {
      const detail = (evt as CustomEvent<NotificationClickDetail>).detail
      const payload = detail?.payload
      if (isIncomingCallNotification(payload)) {
        void openIncomingCallFromNotification(payload, navigate, detail.url)
        return
      }
      if (detail?.url) navigate(detail.url)
    }
    window.addEventListener(NOTIFICATION_CLICK_EVENT, handler)
    return () => window.removeEventListener(NOTIFICATION_CLICK_EVENT, handler)
  }, [navigate])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const huddleId = params.get('joinHuddle')
    if (!huddleId) return

    const conversationId = conversationIdFromPath(location.pathname)
    if (!conversationId) return

    void openIncomingCallLobby({ huddleId, conversationId })
    params.delete('joinHuddle')
    const nextSearch = params.toString()
    navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ''}${location.hash}`, {
      replace: true,
    })
  }, [location.hash, location.pathname, location.search, navigate])
}

async function reconcileIncomingCalls(show: (data: CallIncomingEvent) => void): Promise<void> {
  try {
    const huddles = await getIncomingHuddles()
    for (const h of huddles) show(h)
  } catch (err) {
    console.warn('[calls] reconcile incoming failed', err)
  }
}

function coercePayload(data: Record<string, unknown>): BrowserNotificationPayload {
  const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)
  return {
    type: str(data.type),
    title: str(data.title),
    body: str(data.body),
    tag: str(data.tag),
    projectId: str(data.projectId) ?? null,
    conversationId: str(data.conversationId),
    huddleId: str(data.huddleId),
    messageId: str(data.messageId),
    parentMessageId: str(data.parentMessageId),
    taskId: str(data.taskId),
    deliverableId: str(data.deliverableId),
    meetingId: str(data.meetingId),
  }
}

interface NotificationClickDetail {
  url?: string
  payload?: BrowserNotificationPayload
}

function isIncomingCallNotification(
  payload: BrowserNotificationPayload | undefined,
): payload is BrowserNotificationPayload & { huddleId: string; conversationId: string } {
  return (
    payload?.type === 'CALL_INCOMING' &&
    typeof payload.huddleId === 'string' &&
    typeof payload.conversationId === 'string'
  )
}

async function openIncomingCallFromNotification(
  payload: BrowserNotificationPayload & { huddleId: string; conversationId: string },
  navigate: ReturnType<typeof useNavigate>,
  url?: string,
): Promise<void> {
  const cleanUrl = stripJoinHuddleParam(url ?? `/conversations/${payload.conversationId}`)
  navigate(cleanUrl)
  await openIncomingCallLobby(payload)
}

async function openIncomingCallLobby({
  huddleId,
  conversationId,
}: {
  huddleId: string
  conversationId: string
}): Promise<void> {
  const toastId = `incoming-call:${huddleId}`
  const current = useHuddleStore.getState()
  const joinable = await findJoinableIncomingCall({
    huddleId,
    conversationId,
    localIncomingCalls: current.incomingCalls,
    fetchIncoming: getIncomingHuddles,
  }).catch(() => null)
  if (!joinable) {
    cancelIncomingRing(huddleId)
    toast.dismiss(toastId)
    closeBrowserNotificationByTag(toastId)
    current.removeIncomingCall(huddleId)
    toast.warning('Huddle has ended')
    return
  }

  const state = useHuddleStore.getState()
  const opened = state.tryAcceptIncomingCall({ conversationId, huddleId })
  if (!opened.ok) {
    toast.warning(
      opened.reason === 'huddle-window'
        ? 'A huddle is already open in another window'
        : 'Leave your current huddle before joining another',
    )
    return
  }
  dismissIncomingRing(huddleId)
  toast.dismiss(toastId)
  closeBrowserNotificationByTag(toastId)
}

function stripJoinHuddleParam(url: string): string {
  const parsed = new URL(url, window.location.origin)
  parsed.searchParams.delete('joinHuddle')
  return `${parsed.pathname}${parsed.search}${parsed.hash}`
}

function conversationIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/conversations\/([^/]+)$/)
  return match?.[1] ?? null
}
