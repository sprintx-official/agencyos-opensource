// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChatNotification } from '@/shared/lib/chat-store'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get } }))

import { useNotificationPages } from './use-notification-pages'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

function notification(id: string, isRead: boolean): ChatNotification {
  return {
    id,
    type: 'TASK_ASSIGNED',
    title: 'Task assigned',
    body: 'Review the task',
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

describe('useNotificationPages', () => {
  it('loads and advances unread and earlier pages independently', async () => {
    mocks.get.mockImplementation(
      (_path: string, config: { params: { section: string; cursor?: string } }) => {
        const { section, cursor } = config.params
        if (section === 'unread' && !cursor) {
          return Promise.resolve({
            data: {
              data: [notification('unread-1', false)],
              nextCursor: 'unread-next',
              unreadCount: 21,
            },
          })
        }
        if (section === 'unread') {
          return Promise.resolve({
            data: { data: [notification('unread-21', false)], nextCursor: null, unreadCount: 21 },
          })
        }
        if (!cursor) {
          return Promise.resolve({
            data: {
              data: [notification('earlier-1', true)],
              nextCursor: 'earlier-next',
              unreadCount: 21,
            },
          })
        }
        return Promise.resolve({
          data: { data: [notification('earlier-21', true)], nextCursor: null, unreadCount: 21 },
        })
      },
    )

    let pages: ReturnType<typeof useNotificationPages> | undefined
    function Harness() {
      pages = useNotificationPages(true)
      return null
    }
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, refetchInterval: false } },
    })

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Harness />
        </QueryClientProvider>,
      )
    })
    await act(async () => {
      await vi.waitFor(() => expect(pages?.unread.notifications).toHaveLength(1))
      await vi.waitFor(() => expect(pages?.earlier.notifications).toHaveLength(1))
    })

    expect(mocks.get).toHaveBeenCalledWith('/notifications', {
      params: { section: 'unread', limit: 20 },
    })
    expect(mocks.get).toHaveBeenCalledWith('/notifications', {
      params: { section: 'earlier', limit: 20 },
    })
    expect(pages?.unread.unreadCount).toBe(21)

    await act(async () => {
      await pages?.unread.fetchNextPage()
      await vi.waitFor(() => expect(pages?.unread.notifications).toHaveLength(2))
    })
    expect(pages?.unread.notifications.map((item) => item.id)).toEqual(['unread-1', 'unread-21'])
    expect(pages?.earlier.notifications.map((item) => item.id)).toEqual(['earlier-1'])
    expect(mocks.get).toHaveBeenCalledWith('/notifications', {
      params: { section: 'unread', limit: 20, cursor: 'unread-next' },
    })

    await act(async () => {
      await pages?.earlier.fetchNextPage()
      await vi.waitFor(() => expect(pages?.earlier.notifications).toHaveLength(2))
    })
    expect(pages?.earlier.notifications.map((item) => item.id)).toEqual(['earlier-1', 'earlier-21'])
    expect(mocks.get).toHaveBeenCalledWith('/notifications', {
      params: { section: 'earlier', limit: 20, cursor: 'earlier-next' },
    })
  })
})
