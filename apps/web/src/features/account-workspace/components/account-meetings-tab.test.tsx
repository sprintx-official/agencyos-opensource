// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { AccountMeetingsTab } from './account-meetings-tab'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('@/shared/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}))

const roots: Root[] = []
const clients: QueryClient[] = []
const originalAuth = useAuthStore.getState()

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  for (const client of clients.splice(0)) client.clear()
  useAuthStore.setState(originalAuth)
  document.body.replaceChildren()
  vi.resetAllMocks()
})

async function render(role = 'OWNER') {
  useAuthStore.setState({ user: { id: 'user-1', role } as never })
  vi.mocked(api.get).mockImplementation(async (url) => ({
    data: {
      data: url === '/accounts/options' ? [{ id: 'account-1', name: 'David' }] : [],
    },
  }))
  vi.mocked(api.post).mockResolvedValue({ data: { data: { id: 'new-meeting' } } })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  clients.push(client)
  client.setQueryData(['account-workspace', 'meetings', 'account-1'], [])
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <AccountMeetingsTab accountId="account-1" />
      </QueryClientProvider>,
    )
  })
  return { container, client }
}

function button(text: string) {
  return Array.from(document.querySelectorAll('button')).find(
    (element) => element.textContent?.trim() === text,
  )
}

describe('AccountMeetingsTab', () => {
  it('creates a past meeting for the current account and refreshes its list', async () => {
    const { client } = await render()
    const add = button('Add Meeting')
    expect(add).toBeDefined()
    await act(async () => add!.click())
    const title = document.querySelector<HTMLInputElement>(
      'input[placeholder="e.g. Q2 Kickoff Call"]',
    )!
    const dates = document.querySelectorAll<HTMLInputElement>('input[type="datetime-local"]')
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      for (const [input, value] of [
        [title, 'Client follow-up'],
        [dates[0], '2026-10-05T10:00'],
        [dates[1], '2026-10-05T10:30'],
      ] as const) {
        setValue.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    })
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    await act(async () => {
      document
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    expect(api.post).toHaveBeenCalledWith(
      '/meetings',
      expect.objectContaining({
        accountId: 'account-1',
        title: 'Client follow-up',
        startTime: new Date('2026-10-05T10:00').toISOString(),
        endTime: new Date('2026-10-05T10:30').toISOString(),
      }),
    )
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['account-workspace', 'meetings'] })
  })

  it('does not offer meeting creation to read-only users', async () => {
    await render('BUILDER')
    expect(button('Add Meeting')).toBeUndefined()
  })
})
