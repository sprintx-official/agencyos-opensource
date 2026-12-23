// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatNotification } from '@/shared/lib/chat-store'
import { useChatStore } from '@/shared/lib/chat-store'

const mocks = vi.hoisted(() => ({
  patch: vi.fn(),
  useNotificationPages: vi.fn(),
}))

vi.mock('./enable-notifications-banner', () => ({ EnableNotificationsBanner: () => null }))
vi.mock('./user-avatar', () => ({
  UserAvatar: ({ name }: { name: string }) => <span>{name}</span>,
}))
vi.mock('@/shared/lib/browser-notification', () => ({ fire: vi.fn() }))
vi.mock('@/shared/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: mocks.patch },
}))
vi.mock('@/shared/hooks/use-notification-pages', () => ({
  useNotificationPages: mocks.useNotificationPages,
}))

import { NotificationBell } from './notification-bell'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  mocks.patch.mockResolvedValue({ data: { ok: true } })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  useChatStore.getState().setUnreadCount(0)
})

function notification(id: string, isRead: boolean): ChatNotification {
  return {
    id,
    type: 'TASK_ASSIGNED',
    title: isRead ? 'Earlier task' : 'Unread task',
    body: 'Review the launch checklist',
    messageId: '',
    parentMessageId: null,
    projectId: 'project-1',
    entityType: 'TASK',
    entityId: 'task-1',
    isRead,
    createdAt: '2026-08-19T10:00:00.000Z',
    message: null,
    conversation: null,
  }
}

function pageState(notifications: ChatNotification[], unreadCount?: number) {
  return {
    notifications,
    unreadCount,
    hasNextPage: false,
    isLoading: false,
    isError: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    fetchNextPage: vi.fn(),
    refetch: vi.fn(),
  }
}

function renderBell(unreadCount: number) {
  useChatStore.getState().setUnreadCount(unreadCount)
  mocks.useNotificationPages.mockReturnValue({
    unread: pageState(unreadCount > 0 ? [notification('unread-1', false)] : [], unreadCount),
    earlier: pageState([notification('earlier-1', true)]),
  })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  })
  const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
  act(() => {
    root.render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <NotificationBell />
        </QueryClientProvider>
      </MemoryRouter>,
    )
  })
  const trigger = container.querySelector('button[title="Notifications"]') as HTMLButtonElement
  act(() => trigger.click())
  return { container, invalidateQueries }
}

function selectedTab(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>('[role="tab"]')].find(
    (tab) => tab.getAttribute('aria-selected') === 'true',
  )
}

describe('NotificationBell', () => {
  it('opens the unread tab when unread notifications exist', () => {
    const { container } = renderBell(3)

    expect(selectedTab(container)?.textContent).toBe('Unread (3)')
    expect(container.textContent).toContain('Unread task')
  })

  it('opens the earlier tab when there are no unread notifications', () => {
    const { container } = renderBell(0)

    expect(selectedTab(container)?.textContent).toBe('Earlier')
    expect(container.textContent).toContain('Earlier task')
  })

  it('moves to earlier after marking every notification read', async () => {
    const { container, invalidateQueries } = renderBell(3)
    const markAll = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === 'Mark all read',
    )!

    await act(async () => {
      markAll.click()
      await vi.waitFor(() => expect(mocks.patch).toHaveBeenCalledWith('/notifications/read-all'))
      await vi.waitFor(() => expect(selectedTab(container)?.textContent).toBe('Earlier'))
    })

    expect(useChatStore.getState().unreadCount).toBe(0)
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['notifications'] })
  })

  it('keeps the wider dialog and taller scroll region', () => {
    const { container } = renderBell(1)
    const dialog = container.querySelector('[role="dialog"]') as HTMLElement
    const listRegion = container.querySelector('[aria-label="Notification list"]') as HTMLElement

    expect(dialog.className.split(' ')).toContain('theme-light')
    expect(dialog.querySelector('h4')?.classList).toContain('text-base')
    expect(dialog.className).toContain('md:w-[420px]')
    expect(listRegion.className).toContain('max-h-[min(560px,70vh)]')
    expect(listRegion.className).toContain('overflow-y-auto')
  })
})
