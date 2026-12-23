// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

const apiMock = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/shared/lib/api', () => ({ api: apiMock }))

import { useChatAttendanceStatus } from '../api'
import { ChatAttendanceStatusBadge } from './chat-attendance-status'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

describe('ChatAttendanceStatusBadge', () => {
  it.each([
    ['PRESENT', 'Present', 'bg-tag-green', 'text-tag-green-text'],
    ['ABSENT', 'Absent', 'bg-tag-red', 'text-tag-red-text'],
    ['ON_BREAK', 'On break', 'bg-tag-amber', 'text-tag-amber-text'],
    ['ON_LEAVE', 'On leave', 'bg-tag-purple', 'text-tag-purple-text'],
  ] as const)('renders %s with the attendance palette', (status, label, background, text) => {
    const { container } = render(<ChatAttendanceStatusBadge status={status} />)
    const badge = container.firstElementChild as HTMLElement

    expect(badge.textContent).toBe(label)
    expect(badge.classList).toContain(background)
    expect(badge.classList).toContain(text)
  })

  it('renders nothing when there is no public attendance status', () => {
    const { container } = render(<ChatAttendanceStatusBadge status={null} />)

    expect(container.childElementCount).toBe(0)
  })
})

describe('useChatAttendanceStatus', () => {
  it('fetches and caches the requested user status under the chat-status key', async () => {
    apiMock.get.mockResolvedValue({ data: { data: { status: 'ON_LEAVE' } } })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { container } = renderWithClient(<StatusHarness userId="user-123" />, client)

    await vi.waitFor(() => expect(container.textContent).toBe('ON_LEAVE'))

    expect(apiMock.get).toHaveBeenCalledWith('/attendance/users/user-123/today-status')
    expect(client.getQueryData(['attendance', 'chat-status', 'user-123'])).toBe('ON_LEAVE')
  })

  it('does not query attendance when no user ID is available', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderWithClient(<StatusHarness />, client)
    await act(async () => {})

    expect(apiMock.get).not.toHaveBeenCalled()
  })
})

function StatusHarness({ userId }: { userId?: string }) {
  const { data } = useChatAttendanceStatus(userId)
  return <span>{data ?? ''}</span>
}

function render(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(node))
  return { container }
}

function renderWithClient(node: React.ReactNode, client: QueryClient) {
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
}
