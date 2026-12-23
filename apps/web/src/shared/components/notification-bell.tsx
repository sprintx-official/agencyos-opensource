import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useChatStore, type ChatNotification } from '@/shared/lib/chat-store'
import { useAuthStore } from '@/shared/lib/auth'
import {
  notificationDeepLink,
  scheduledStartMeetingIdFromNotification,
} from '@/shared/lib/notification-click'
import { useHuddleStore, type OpenLobbyBlockReason } from '@/features/calls/store/huddle-store'
import { EnableNotificationsBanner } from './enable-notifications-banner'
import { fire as fireBrowserNotification } from '@/shared/lib/browser-notification'
import { NotificationTabs, type NotificationTab } from './notification-tabs'
import { useNotificationPages } from '@/shared/hooks/use-notification-pages'
import {
  useAccessRequestDecision,
  useJoinScheduledHuddle,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '@/shared/hooks/use-notification-actions'

function lobbyBlockMessage(reason: OpenLobbyBlockReason): string {
  return reason === 'huddle-window'
    ? 'A huddle is already open in another window'
    : 'Leave your current huddle before joining another'
}

type ApiError = { response?: { data?: { error?: { message?: string } } } }

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<NotificationTab>('unread')
  const panelRef = useRef<HTMLDivElement>(null)
  const knownNotificationIdsRef = useRef<Set<string> | null>(null)
  const navigate = useNavigate()
  const storeUnread = useChatStore((s) => s.unreadCount)
  const role = useAuthStore((s) => s.user?.role)
  const pages = useNotificationPages(open)
  const unreadNotifications = pages.unread.notifications
  const serverUnread = pages.unread.unreadCount
  const unreadCount = Math.max(storeUnread, serverUnread)

  useEffect(() => {
    if (pages.unread.isLoading || pages.unread.isError) return
    useChatStore.getState().setUnreadCount(serverUnread)
  }, [pages.unread.isError, pages.unread.isLoading, serverUnread])

  useEffect(() => {
    if (pages.unread.isLoading) return
    const latestNotifications = unreadNotifications.slice(0, 20)
    if (!knownNotificationIdsRef.current) {
      knownNotificationIdsRef.current = new Set(
        latestNotifications.map((notification) => notification.id),
      )
      return
    }

    const knownIds = knownNotificationIdsRef.current
    for (const notification of latestNotifications) {
      if (knownIds.has(notification.id)) continue
      knownIds.add(notification.id)
      if (notification.type !== 'CALENDAR_REMINDER' || notification.isRead) continue

      const calendarEventId = notification.entityId?.split(':')[0]
      fireBrowserNotification({
        type: notification.type,
        title: notification.title || 'Reminder',
        body: notification.body,
        tag: calendarEventId ? `calendar:${calendarEventId}` : `notification:${notification.id}`,
      })
    }
  }, [pages.unread.isLoading, unreadNotifications])

  const markReadMutation = useMarkNotificationRead()
  const markAllReadMutation = useMarkAllNotificationsRead(() => {
    useChatStore.getState().setUnreadCount(0)
    setActiveTab('earlier')
  })
  const joinHuddleMutation = useJoinScheduledHuddle()
  const accessDecisionMutation = useAccessRequestDecision()

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  const openScheduledStartHuddle = async (meetingId: string): Promise<boolean> => {
    try {
      const joined = await joinHuddleMutation.mutateAsync(meetingId)
      const opened = useHuddleStore.getState().tryOpenLobby(joined)
      if (!opened.ok) {
        toast.warning(lobbyBlockMessage(opened.reason))
      }
      return opened.ok
    } catch (err) {
      const e = err as ApiError
      toast.error(e.response?.data?.error?.message || 'Failed to join meeting huddle')
      return false
    }
  }

  const handleNotificationClick = async (n: ChatNotification) => {
    if (!n.isRead) {
      markReadMutation.mutate(n.id)
    }
    const scheduledMeetingId = scheduledStartMeetingIdFromNotification(n)
    if (scheduledMeetingId) {
      setOpen(false)
      const opened = await openScheduledStartHuddle(scheduledMeetingId)
      if (opened) return
    }
    const url = notificationDeepLink(n, role)
    if (url !== '/') navigate(url)
    setOpen(false)
  }

  const handleGrant = async (n: ChatNotification) => {
    if (!n.entityId) return
    try {
      await accessDecisionMutation.mutateAsync({ requestId: n.entityId, decision: 'grant' })
      toast.success('Access granted')
    } catch {
      toast.error('Could not grant access')
    }
  }

  const handleDismiss = async (n: ChatNotification) => {
    if (!n.entityId) return
    try {
      await accessDecisionMutation.mutateAsync({ requestId: n.entityId, decision: 'deny' })
    } catch {
      toast.error('Could not dismiss')
    }
  }

  const handleToggle = () => {
    const nextOpen = !open
    if (nextOpen) setActiveTab(unreadCount > 0 ? 'unread' : 'earlier')
    setOpen(nextOpen)
  }

  return (
    <div ref={panelRef} className="relative">
      <button
        onClick={handleToggle}
        className="relative p-2 text-muted hover:text-ink hover:bg-warm rounded-lg transition-colors"
        title="Notifications"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center min-w-[18px] px-1">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="theme-light fixed left-2 right-2 top-[calc(env(safe-area-inset-top,0px)+56px)] z-50 flex max-h-[70vh] flex-col overflow-hidden rounded-xl border border-border bg-panel shadow-lg md:absolute md:bottom-0 md:left-full md:right-auto md:top-auto md:ml-2 md:w-[420px] md:max-h-none"
        >
          <EnableNotificationsBanner />
          <div className="flex flex-shrink-0 items-center justify-between border-b border-border px-4 py-3">
            <h4 className="text-base font-semibold text-ink">Notifications</h4>
            {unreadCount > 0 && activeTab === 'unread' && (
              <button
                onClick={() => markAllReadMutation.mutate()}
                className="rounded px-1 py-1 text-sm font-medium text-blue-600 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Mark all read
              </button>
            )}
          </div>
          <div
            aria-label="Notification list"
            className="min-h-0 max-h-[min(560px,70vh)] overflow-y-auto"
          >
            <NotificationTabs
              activeTab={activeTab}
              onTabChange={setActiveTab}
              unreadCount={unreadCount}
              unread={{
                notifications: unreadNotifications,
                hasMore: Boolean(pages.unread.hasNextPage),
                isLoading: pages.unread.isLoading,
                isError: pages.unread.isError,
                isLoadingMore: pages.unread.isFetchingNextPage,
                isLoadMoreError: pages.unread.isFetchNextPageError,
                onLoadMore: () => void pages.unread.fetchNextPage(),
                onRetry: () => void pages.unread.refetch(),
              }}
              earlier={{
                notifications: pages.earlier.notifications,
                hasMore: Boolean(pages.earlier.hasNextPage),
                isLoading: pages.earlier.isLoading,
                isError: pages.earlier.isError,
                isLoadingMore: pages.earlier.isFetchingNextPage,
                isLoadMoreError: pages.earlier.isFetchNextPageError,
                onLoadMore: () => void pages.earlier.fetchNextPage(),
                onRetry: () => void pages.earlier.refetch(),
              }}
              onSelect={handleNotificationClick}
              onGrant={handleGrant}
              onDismiss={handleDismiss}
            />
          </div>
        </div>
      )}
    </div>
  )
}
