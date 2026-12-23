// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChatNotification } from '@/shared/lib/chat-store'

vi.mock('./user-avatar', () => ({
  UserAvatar: ({ name }: { name: string }) => <span>{name}</span>,
}))

import { NotificationTabs, type NotificationTabsProps } from './notification-tabs'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function notification(id: string, title: string, isRead: boolean): ChatNotification {
  return {
    id,
    type: 'TASK_ASSIGNED',
    title,
    body: '',
    messageId: '',
    parentMessageId: null,
    projectId: null,
    entityType: 'TASK',
    entityId: 'task-1',
    isRead,
    createdAt: '2026-08-19T10:00:00.000Z',
    message: null,
    conversation: null,
  }
}

function renderTabs(overrides: Partial<NotificationTabsProps> = {}) {
  const onTabChange = vi.fn()
  const onUnreadLoadMore = vi.fn()
  const onEarlierLoadMore = vi.fn()
  const props: NotificationTabsProps = {
    activeTab: 'unread',
    onTabChange,
    unreadCount: 24,
    unread: {
      notifications: [notification('unread-1', 'Unread task', false)],
      hasMore: true,
      onLoadMore: onUnreadLoadMore,
    },
    earlier: {
      notifications: [notification('earlier-1', 'Earlier task', true)],
      hasMore: true,
      onLoadMore: onEarlierLoadMore,
    },
    onSelect: () => undefined,
    onGrant: () => undefined,
    onDismiss: () => undefined,
    ...overrides,
  }
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<NotificationTabs {...props} />))
  return { container, root, props, onTabChange, onUnreadLoadMore, onEarlierLoadMore }
}

describe('NotificationTabs', () => {
  it('renders only the selected collection and exposes the unread count', () => {
    const { container } = renderTabs()
    const tabs = [...container.querySelectorAll<HTMLElement>('[role="tab"]')]

    expect(tabs.map((tab) => tab.textContent)).toEqual(['Unread (24)', 'Earlier'])
    expect(tabs[0].getAttribute('aria-selected')).toBe('true')
    expect(tabs[1].getAttribute('aria-selected')).toBe('false')
    expect(tabs[0].classList).toContain('text-sm')
    expect(tabs[0].classList).toContain('focus-visible:ring-2')
    expect(container.textContent).toContain('Unread task')
    expect(container.textContent).not.toContain('Earlier task')
  })

  it('moves between tabs with the ARIA tabs keyboard controls', () => {
    const result = renderTabs({ activeTab: 'earlier' })
    const [unreadTab, earlierTab] = [
      ...result.container.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ]

    act(() =>
      earlierTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })),
    )
    expect(result.onTabChange).toHaveBeenLastCalledWith('unread')
    expect(document.activeElement).toBe(unreadTab)

    act(() => unreadTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })))
    expect(result.onTabChange).toHaveBeenLastCalledWith('earlier')
    expect(document.activeElement).toBe(earlierTab)
  })

  it('changes tabs and loads more only in the active collection', () => {
    const result = renderTabs()
    const earlierTab = result.container.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1]
    act(() => earlierTab.click())
    expect(result.onTabChange).toHaveBeenCalledWith('earlier')

    act(() => {
      result.root.render(<NotificationTabs {...result.props} activeTab="earlier" />)
    })
    expect(result.container.textContent).toContain('Earlier task')
    expect(result.container.textContent).not.toContain('Unread task')

    const loadMore = [...result.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === 'Load more',
    )!
    act(() => loadMore.click())
    expect(result.onEarlierLoadMore).toHaveBeenCalledOnce()
    expect(result.onUnreadLoadMore).not.toHaveBeenCalled()
  })
})
