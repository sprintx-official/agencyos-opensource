import { useChatStore } from './chat-store'
import { getPermission } from './notification-permission'
import { deepLinkFrom } from './deep-link'
import { claimNotification } from './notification-broadcast'
import { isAudioUnlocked, playMessageSound } from './notification-sound'

export interface BrowserNotificationPayload {
  type?: string
  title?: string
  body?: string
  tag?: string
  projectId?: string | null
  conversationId?: string
  huddleId?: string
  messageId?: string
  parentMessageId?: string
  taskId?: string
  deliverableId?: string
  meetingId?: string
}

type AlertNotificationOptions = NotificationOptions & { renotify?: boolean }

export const NOTIFICATION_CLICK_EVENT = 'agency:notification-click'

const activeNotifications = new Map<string, Notification>()
const DEFAULT_AUTO_CLOSE_MS = 10_000
const CALL_INCOMING_AUTO_CLOSE_MS = 45_000

export function fire(payload: BrowserNotificationPayload): void {
  const state = useChatStore.getState()
  const tabActive = typeof document !== 'undefined' && !document.hidden
  const viewingThisConv =
    tabActive && !!payload.conversationId && state.activeConversationId === payload.conversationId
  if (viewingThisConv) return

  const tag = payload.tag ?? defaultTag(payload)
  if (!claimNotification(tag)) return

  const chatNotification = isChatNotification(payload.type)
  const willPlayChime =
    isAudioUnlocked() && (tabActive || chatNotification || payload.type === 'CALENDAR_REMINDER')
  if (willPlayChime) playMessageSound()

  if (getPermission() !== 'granted') return

  const options: AlertNotificationOptions = {
    body: payload.body ?? '',
    tag,
    data: payload,
    silent: willPlayChime,
    renotify: chatNotification,
    requireInteraction: payload.type === 'CALENDAR_REMINDER',
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.ready
      .then((registration) =>
        registration.showNotification(payload.title ?? 'New notification', options),
      )
      .catch(() => showWindowNotification(payload, tag, options))
    return
  }

  showWindowNotification(payload, tag, options)
}

function showWindowNotification(
  payload: BrowserNotificationPayload,
  tag: string,
  options: NotificationOptions,
): void {
  try {
    const n = new Notification(payload.title ?? 'New notification', options)
    activeNotifications.set(tag, n)
    n.onclose = () => {
      if (activeNotifications.get(tag) === n) activeNotifications.delete(tag)
    }
    n.onclick = () => {
      window.focus()
      window.dispatchEvent(
        new CustomEvent(NOTIFICATION_CLICK_EVENT, {
          detail: { url: deepLinkFrom(payload), payload },
        }),
      )
      n.close()
    }
    setTimeout(
      () => n.close(),
      payload.type === 'CALL_INCOMING' ? CALL_INCOMING_AUTO_CLOSE_MS : DEFAULT_AUTO_CLOSE_MS,
    )
  } catch (err) {
    console.warn('browser notification failed', err)
  }
}

export function closeByTag(tag: string): void {
  const active = activeNotifications.get(tag)
  if (active) {
    active.close()
    activeNotifications.delete(tag)
  }

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.controller?.postMessage({ type: 'close-notification', tag })
  void navigator.serviceWorker.ready
    .then(async (registration) => {
      const notifications = await registration.getNotifications({ tag })
      notifications.forEach((notification) => notification.close())
    })
    .catch(() => {})
}

function defaultTag(payload: BrowserNotificationPayload): string {
  if (payload.conversationId) return `conv:${payload.conversationId}`
  if (payload.projectId) return `project:${payload.projectId}`
  if (payload.meetingId) return `meeting:${payload.meetingId}`
  return `notif:${Date.now()}`
}

function isChatNotification(type?: string): boolean {
  return type === 'MESSAGE' || type === 'MENTION' || type === 'THREAD_REPLY'
}
