// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({ api: mocks }))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: { user: { id: string } }) => unknown) =>
    selector({ user: { id: 'user-1' } }),
}))

import { ReminderFormDialog } from './event-form-dialog'

const roots: Root[] = []

function setInputValue(input: HTMLInputElement, value: string) {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function clickExactButton(label: string, within: ParentNode = document) {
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
  mocks.get.mockResolvedValue({ data: { data: [] } })
  mocks.post.mockResolvedValue({ data: { data: { id: 'event-1' } } })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.useRealTimers()
})

describe('ReminderFormDialog', () => {
  it('requests only active internal reminder assignees', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <ReminderFormDialog open onClose={() => undefined} />
        </QueryClientProvider>,
      )
    })

    expect(mocks.get).toHaveBeenCalledWith(
      '/users?status=ACTIVE&role=OWNER&role=BD&role=HR&role=BUILDER',
    )
  })

  it('does not reuse an unfiltered user-list cache for reminder assignees', async () => {
    mocks.get.mockReturnValue(new Promise(() => undefined))
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    client.setQueryData(
      ['users'],
      [
        {
          id: 'client-1',
          firstName: 'Client',
          lastName: 'User',
          role: 'CLIENT',
        },
      ],
    )

    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <ReminderFormDialog open onClose={() => undefined} />
        </QueryClientProvider>,
      )
      await Promise.resolve()
    })

    expect(document.body.textContent).not.toContain('Client User')
  })

  it('creates an event with ISO times selected through the shared picker', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <ReminderFormDialog open onClose={() => undefined} />
        </QueryClientProvider>,
      )
    })

    expect(document.querySelector('input[type="datetime-local"]')).toBeNull()
    setInputValue(document.querySelector('input[placeholder="Quick reminder..."]')!, 'Follow up')

    const pickerTriggers = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
      (button) => button.textContent?.trim() === 'Choose date and time',
    )
    expect(pickerTriggers).toHaveLength(2)

    act(() => pickerTriggers[0]?.click())
    clickExactButton(
      'In 20 minutes',
      document.querySelector('[aria-label="Choose date and time"]')!,
    )
    act(() => pickerTriggers[1]?.click())
    clickExactButton('In 2 hours', document.querySelector('[aria-label="Choose date and time"]')!)
    clickExactButton('Create')

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(mocks.post).toHaveBeenCalledWith('/calendar/events', {
      title: 'Follow up',
      type: 'REMINDER',
      startTime: new Date(2026, 7, 20, 16, 0).toISOString(),
      endTime: new Date(2026, 7, 20, 17, 40).toISOString(),
      isAllDay: false,
      description: undefined,
      assigneeIds: ['user-1'],
    })
  })
})
