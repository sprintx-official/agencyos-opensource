// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import type { TeamsChat } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import { TeamsReader } from './teams-reader'
import { teamsConversation } from './teams-presentation'
vi.mock('@/shared/lib/api', () => ({ api: { get: vi.fn() } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: ReturnType<typeof createRoot>
let client: QueryClient
const observers: IntersectionObserverCallback[] = []
vi.stubGlobal(
  'IntersectionObserver',
  class {
    constructor(callback: IntersectionObserverCallback) {
      observers.push(callback)
    }
    observe() {}
    disconnect() {}
  },
)
HTMLElement.prototype.scrollIntoView = vi.fn()
afterEach(() => {
  if (root) act(() => root.unmount())
  client?.clear()
  document.body.replaceChildren()
  vi.clearAllMocks()
  observers.length = 0
})
const conversation = teamsConversation({
  id: 'chat',
  title: 'Client group',
  accountId: 'a',
  projectId: null,
  account: { id: 'a', name: 'Client' },
  project: null,
  lastSyncedAt: null,
  messageCount: 3,
  webUrl: 'https://teams.microsoft.com/l/chat/x',
} as TeamsChat)
it('uses imported-chat bubbles and header, loads older messages, and offers read-only context actions', async () => {
  vi.mocked(api.get).mockImplementation(
    async (url, options) =>
      ({
        data: {
          data: String(url).includes('/users')
            ? [
                {
                  id: 'staff',
                  role: 'BUILDER',
                  firstName: 'Alex',
                  lastName: 'Staff',
                  avatarUrl: null,
                },
              ]
            : {
                items:
                  Number(options?.params?.page ?? 1) === 1
                    ? [
                        {
                          id: 'new',
                          author: 'Alex Staff',
                          body: 'Latest update',
                          sentAt: '2026-11-04T00:00:00Z',
                          deleted: false,
                          hasAttachments: false,
                        },
                      ]
                    : [
                        {
                          id: 'old',
                          author: 'Client',
                          body: 'Earlier update',
                          sentAt: '2026-11-01T00:00:00Z',
                          deleted: false,
                          hasAttachments: false,
                        },
                      ],
                totalPages: 2,
              },
        },
      }) as never,
  )
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () =>
    root.render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <TeamsReader conversation={conversation} />
        </QueryClientProvider>
      </MemoryRouter>,
    ),
  )
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  expect(host.textContent).toContain('Client group')
  expect(host.querySelector('.rounded-2xl')?.textContent).toContain('Latest update')
  expect(host.textContent).toContain('Team')
  expect(host.textContent).not.toContain('Reparse')
  expect(host.textContent).not.toContain('Import more')
  expect(host.textContent).not.toContain('Page 1 of')
  await act(async () => {
    for (const callback of observers.slice())
      callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  expect(host.textContent).toContain('Earlier update')
  expect(host.textContent).toContain('Latest update')
  const bubble = Array.from(host.querySelectorAll('[data-message-id]')).find((el) =>
    el.textContent?.includes('Latest update'),
  )!
  await act(async () =>
    bubble.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, clientX: 10, clientY: 10 }),
    ),
  )
  expect(host.textContent).toContain('Copy message')
  expect(host.textContent).not.toContain('Delete message')
  expect(vi.mocked(api.get).mock.calls.every(([url]) => !String(url).includes('/import/'))).toBe(
    true,
  )
})
it('stops automatically loading older history after a failed page until Retry', async () => {
  vi.mocked(api.get).mockImplementation(async (url, options) => {
    if (String(url).includes('/users')) return { data: { data: [] } } as never
    if (Number(options?.params?.page ?? 1) === 2) throw new Error('offline')
    return {
      data: {
        data: {
          items: [
            {
              id: 'new',
              author: 'Client',
              body: 'Latest update',
              sentAt: '2026-11-04T00:00:00Z',
              deleted: false,
            },
          ],
          totalPages: 2,
        },
      },
    } as never
  })
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () =>
    root.render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <TeamsReader conversation={conversation} />
        </QueryClientProvider>
      </MemoryRouter>,
    ),
  )
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  const before = observers.length
  await act(async () => {
    observers[before - 1](
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    )
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  expect(host.textContent).toContain('Could not load Teams messages')
  expect(host.textContent).toContain('Latest update')
  expect(observers).toHaveLength(before)
  const pageCalls = () =>
    vi.mocked(api.get).mock.calls.filter(([, options]) => options?.params?.page === 2).length
  expect(pageCalls()).toBe(1)
  await act(async () => {
    Array.from(host.querySelectorAll('button'))
      .find((button) => button.textContent === 'Retry')!
      .click()
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  expect(pageCalls()).toBe(2)
})
