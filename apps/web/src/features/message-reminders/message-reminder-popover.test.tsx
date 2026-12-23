// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({ post: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({
  api: { post: mocks.post },
  extractErrorMessage: (error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback,
}))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: { user: Record<string, unknown> }) => unknown) =>
    selector({
      user: {
        id: 'user-1',
        firstName: 'Sam',
        lastName: 'Brooks',
        avatarUrl: null,
        role: 'OWNER',
      },
    }),
}))
vi.mock('@/shared/hooks/use-clamp-to-viewport', () => ({
  useClampToViewport: () => ({ top: 80, left: 120 }),
}))

import { MessageReminderPopover } from './message-reminder-popover'
import { useMessageReminderStore } from './message-reminder-store'

const roots: Root[] = []
const members = [
  {
    id: 'user-2',
    firstName: 'Ayesha',
    lastName: 'Kerr',
    avatarUrl: null,
    role: 'BUILDER',
  },
  {
    id: 'client-1',
    firstName: 'Client',
    lastName: 'Person',
    avatarUrl: null,
    role: 'CLIENT',
  },
]

function renderPopover() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  act(() => {
    root.render(
      <QueryClientProvider client={client}>
        <MessageReminderPopover />
      </QueryClientProvider>,
    )
  })
  return container
}

function openPopover(extra: Record<string, unknown> = {}) {
  act(() => {
    useMessageReminderStore.getState().open({
      messageId: 'message-1',
      position: { x: 100, y: 100 },
      members,
      ...extra,
    } as never)
  })
}

function clickButton(label: string, within: ParentNode = document) {
  const button = [...within.querySelectorAll('button')].find((candidate) =>
    candidate.textContent?.trim().startsWith(label),
  )
  expect(button).toBeTruthy()
  act(() => button?.click())
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 7, 20, 15, 40, 0, 0))
  mocks.post.mockResolvedValue({ data: { data: { id: 'event-1' } } })
  useMessageReminderStore.setState({
    isOpen: false,
    messageId: null,
    position: null,
    members: [],
  })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.useRealTimers()
})

describe('MessageReminderPopover', () => {
  it('defaults to the current user and lists only internal conversation members', () => {
    const container = renderPopover()
    openPopover()

    expect(container.textContent).toContain('Sam Brooks')
    expect(container.textContent).toContain('Ayesha Kerr')
    expect(container.textContent).not.toContain('Client Person')
    const checked = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
      .filter((input) => input.checked)
      .map((input) => input.value)
    expect(checked).toEqual(['user-1'])
  })

  it('posts the selected schedule and teammates, then closes', async () => {
    const container = renderPopover()
    openPopover()

    const teammate = container.querySelector<HTMLInputElement>('input[value="user-2"]')!
    act(() => teammate.click())
    act(() =>
      container.querySelector<HTMLButtonElement>('[data-reminder-date] > div > button')?.click(),
    )
    clickButton('In 2 hours', document.querySelector('[aria-label="Choose date and time"]')!)
    clickButton('Create reminder', container)

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(mocks.post).toHaveBeenCalledWith('/calendar/message-reminders', {
      messageId: 'message-1',
      remindAt: new Date(2026, 7, 20, 17, 40).toISOString(),
      assigneeIds: ['user-1', 'user-2'],
    })
    expect(useMessageReminderStore.getState().isOpen).toBe(false)
  })

  it('keeps the popover open and displays a clear API error', async () => {
    mocks.post.mockRejectedValue(new Error('Every assignee must have access to this conversation'))
    const container = renderPopover()
    openPopover()

    clickButton('Create reminder', container)
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(container.textContent).toContain('Every assignee must have access to this conversation')
    expect(useMessageReminderStore.getState().isOpen).toBe(true)
  })

  it('never stores or renders source message content', () => {
    const container = renderPopover()
    openPopover({ messageContent: 'PRIVATE MESSAGE BODY MUST NOT APPEAR' })

    expect(useMessageReminderStore.getState()).not.toHaveProperty('messageContent')
    expect(container.textContent).not.toContain('PRIVATE MESSAGE BODY MUST NOT APPEAR')
  })
})
