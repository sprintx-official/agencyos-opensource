// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@agencyos/types'
import { usePresenceStore } from '@/shared/lib/presence-store'
import { useAuthStore } from '@/shared/lib/auth'
import { useHuddleStore } from '@/features/calls/store/huddle-store'

const apiMock = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/shared/lib/api', () => ({ api: apiMock }))

import { UserHoverCard } from './user-hover-card'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []
const user: User = {
  id: 'user-123',
  firstName: 'Maya',
  lastName: 'Avery',
  email: 'maya.avery@example.com',
  phone: null,
  designation: 'People Operations',
  avatarUrl: null,
  status: 'ACTIVE',
  timezone: 'Asia/Karachi',
  createdAt: '2026-01-01T00:00:00.000Z',
  role: 'HR',
}

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  usePresenceStore.getState().setOnlineUserIds([])
  useAuthStore.setState({ user: null })
  useHuddleStore.getState().clearActive()
  vi.clearAllMocks()
})

describe('UserHoverCard', () => {
  it('keeps the trigger wrapper from stretching to the height of a flex row', () => {
    const { container } = renderCard()

    expect(container.firstElementChild?.classList).toContain('self-start')
  })

  it('shows presence and attendance status together after opening', async () => {
    apiMock.get.mockImplementation(async (url: string) => {
      if (url === '/users') return { data: { data: [user] } }
      if (url === '/attendance/users/user-123/today-status') {
        return { data: { data: { status: 'ON_BREAK' } } }
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const { container } = renderCard()
    const trigger = container.firstElementChild as HTMLElement
    trigger.getBoundingClientRect = () =>
      ({ top: 10, bottom: 30, left: 20, right: 40, width: 20, height: 20 }) as DOMRect

    act(() => trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })))
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
    await act(async () => {
      await vi.waitFor(() => expect(document.body.textContent).toContain('Offline'))
    })

    expect(document.body.textContent).toContain('Offline')
    expect(document.body.textContent).toContain('On break')
  })

  it('shows the local user as in a huddle while a huddle is active', async () => {
    apiMock.get.mockImplementation(async (url: string) =>
      url === '/users' ? { data: { data: [user] } } : { data: { data: { status: 'PRESENT' } } },
    )
    useAuthStore.setState({ user: user as never })
    useHuddleStore.getState().setActive({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'live',
    })

    const { container } = renderCard()
    const trigger = container.firstElementChild as HTMLElement
    trigger.getBoundingClientRect = () =>
      ({ top: 10, bottom: 30, left: 20, right: 40, width: 20, height: 20 }) as DOMRect

    act(() => trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })))
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
    await act(async () => {
      await vi.waitFor(() => expect(document.body.textContent).toContain('In huddle'))
    })

    expect(document.body.textContent).toContain('In huddle')
    expect(document.body.textContent).not.toContain('Online')
  })

  it('shows the local user as in a huddle when the call is in a separate window', async () => {
    apiMock.get.mockImplementation(async (url: string) =>
      url === '/users' ? { data: { data: [user] } } : { data: { data: { status: 'PRESENT' } } },
    )
    useAuthStore.setState({ user: user as never })
    useHuddleStore.getState().setHuddleWindow({
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      lastSeenAt: Date.now(),
    })

    const { container } = renderCard()
    const trigger = container.firstElementChild as HTMLElement
    trigger.getBoundingClientRect = () =>
      ({ top: 10, bottom: 30, left: 20, right: 40, width: 20, height: 20 }) as DOMRect

    act(() => trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })))
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
    await act(async () => {
      await vi.waitFor(() => expect(document.body.textContent).toContain('In huddle'))
    })

    expect(document.body.textContent).toContain('In huddle')
  })
})

function renderCard() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  act(() => {
    root.render(
      <QueryClientProvider client={client}>
        <UserHoverCard userId="user-123" openDelayMs={0}>
          <button type="button">Maya</button>
        </UserHoverCard>
      </QueryClientProvider>,
    )
  })
  return { container }
}
