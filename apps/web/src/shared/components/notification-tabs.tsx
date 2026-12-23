import type { ChatNotification } from '@/shared/lib/chat-store'
import { NotificationList } from './notification-list'

export type NotificationTab = 'unread' | 'earlier'

interface NotificationTabState {
  notifications: ChatNotification[]
  hasMore?: boolean
  isLoading?: boolean
  isError?: boolean
  isLoadingMore?: boolean
  isLoadMoreError?: boolean
  onLoadMore?: () => void
  onRetry?: () => void
}

export interface NotificationTabsProps {
  activeTab: NotificationTab
  onTabChange: (tab: NotificationTab) => void
  unreadCount: number
  unread: NotificationTabState
  earlier: NotificationTabState
  onSelect: (notification: ChatNotification) => void
  onGrant: (notification: ChatNotification) => void
  onDismiss: (notification: ChatNotification) => void
}

export function NotificationTabs({
  activeTab,
  onTabChange,
  unreadCount,
  unread,
  earlier,
  onSelect,
  onGrant,
  onDismiss,
}: NotificationTabsProps) {
  const active = activeTab === 'unread' ? unread : earlier

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentTab: NotificationTab,
  ) => {
    let nextTab: NotificationTab | null = null
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      nextTab = currentTab === 'unread' ? 'earlier' : 'unread'
    } else if (event.key === 'Home') {
      nextTab = 'unread'
    } else if (event.key === 'End') {
      nextTab = 'earlier'
    }
    if (!nextTab) return

    event.preventDefault()
    onTabChange(nextTab)
    document.getElementById(`notification-${nextTab}-tab`)?.focus()
  }

  return (
    <>
      <div
        role="tablist"
        aria-label="Notification status"
        className="sticky top-0 z-10 grid grid-cols-2 border-b border-border bg-panel px-2 pt-1"
      >
        <TabButton
          id="notification-unread-tab"
          panelId="notification-tab-panel"
          selected={activeTab === 'unread'}
          onClick={() => onTabChange('unread')}
          onKeyDown={(event) => handleTabKeyDown(event, 'unread')}
        >
          Unread ({unreadCount})
        </TabButton>
        <TabButton
          id="notification-earlier-tab"
          panelId="notification-tab-panel"
          selected={activeTab === 'earlier'}
          onClick={() => onTabChange('earlier')}
          onKeyDown={(event) => handleTabKeyDown(event, 'earlier')}
        >
          Earlier
        </TabButton>
      </div>
      <div
        id="notification-tab-panel"
        role="tabpanel"
        aria-labelledby={`notification-${activeTab}-tab`}
      >
        <NotificationList
          {...active}
          emptyMessage={
            activeTab === 'unread' ? 'No unread notifications' : 'No earlier notifications'
          }
          onSelect={onSelect}
          onGrant={onGrant}
          onDismiss={onDismiss}
        />
      </div>
    </>
  )
}

function TabButton({
  id,
  panelId,
  selected,
  onClick,
  onKeyDown,
  children,
}: {
  id: string
  panelId: string
  selected: boolean
  onClick: () => void
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void
  children: React.ReactNode
}) {
  return (
    <button
      id={id}
      type="button"
      role="tab"
      aria-controls={panelId}
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={`border-b-2 px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
        selected ? 'border-blue-500 text-ink' : 'border-transparent text-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}
