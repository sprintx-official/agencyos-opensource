// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChatNotification } from '@/shared/lib/chat-store'

vi.mock('./user-avatar', () => ({
  UserAvatar: ({ name }: { name: string }) => <span>{name}</span>,
}))

import { NotificationList, type NotificationListProps } from './notification-list'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function renderList(overrides: Partial<NotificationListProps> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => {
    root.render(
      <NotificationList
        notifications={[]}
        onSelect={() => undefined}
        onGrant={() => undefined}
        onDismiss={() => undefined}
        {...overrides}
      />,
    )
  })
  return container
}

function notification(overrides: Partial<ChatNotification>): ChatNotification {
  return {
    id: 'notification-1',
    type: 'TASK_ASSIGNED',
    title: 'You were assigned a task',
    body: 'Review the launch checklist',
    messageId: '',
    parentMessageId: null,
    projectId: 'project-1',
    entityType: 'TASK',
    entityId: 'task-1',
    isRead: false,
    createdAt: '2026-08-19T10:00:00.000Z',
    message: null,
    conversation: null,
    ...overrides,
  }
}

describe('NotificationList', () => {
  it('renders categorized rows in the supplied page order', () => {
    const container = renderList({
      notifications: [
        notification({ id: 'mention-1', type: 'MENTION', title: 'You were mentioned' }),
        notification({ id: 'task-1' }),
      ],
    })

    expect(container.textContent).toContain('Conversations')
    expect(container.textContent).toContain('Work')
    expect(container.textContent!.indexOf('You were mentioned')).toBeLessThan(
      container.textContent!.indexOf('You were assigned a task'),
    )
    const row = container.querySelector<HTMLElement>('[role="button"]')!
    const paragraphs = row.querySelectorAll('p')
    const metadata = row.querySelector<HTMLElement>('.mt-1')!
    expect(row.classList).toContain('focus-visible:ring-2')
    expect(paragraphs[0].classList).toContain('text-sm')
    expect(paragraphs[1].classList).toContain('text-[13px]')
    expect(metadata.classList).toContain('text-xs')
  })

  it('shows the supplied empty state', () => {
    const container = renderList({ emptyMessage: 'No unread notifications' })

    expect(container.textContent).toContain('No unread notifications')
  })

  it('shows initial loading and retry states', () => {
    const loading = renderList({ isLoading: true })
    expect(loading.textContent).toContain('Loading…')

    const onRetry = vi.fn()
    const failed = renderList({ isError: true, onRetry })
    const retry = failed.querySelector('button') as HTMLButtonElement
    expect(retry.textContent).toContain('Retry')
    act(() => retry.click())
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('keeps rows visible while loading or retrying another page', () => {
    const onLoadMore = vi.fn()
    const loading = renderList({
      notifications: [notification({})],
      hasMore: true,
      isLoadingMore: true,
      onLoadMore,
    })
    const loadingButton = loading.querySelector('button') as HTMLButtonElement
    expect(loading.textContent).toContain('You were assigned a task')
    expect(loadingButton.textContent).toContain('Loading…')
    expect(loadingButton.disabled).toBe(true)

    const failed = renderList({
      notifications: [notification({ id: 'failed-page' })],
      isLoadMoreError: true,
      onLoadMore,
    })
    const retryButton = failed.querySelector('button') as HTMLButtonElement
    expect(failed.textContent).toContain('You were assigned a task')
    expect(retryButton.textContent).toContain('Retry')
    act(() => retryButton.click())
    expect(onLoadMore).toHaveBeenCalledOnce()
  })
})
