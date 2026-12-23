// @vitest-environment jsdom
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '@/shared/lib/api'
import { TeamsPanel } from './index'
vi.mock('@/shared/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
  extractErrorMessage: (_: unknown, fallback: string) => fallback,
}))
vi.mock('./teams-reader', () => ({
  TeamsReader: ({ headerActions }: { headerActions?: ReactNode }) => (
    <header>{headerActions}</header>
  ),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: ReturnType<typeof createRoot>
let client: QueryClient
afterEach(() => {
  if (root) act(() => root.unmount())
  client?.clear()
  vi.clearAllMocks()
  document.body.replaceChildren()
})
async function render() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <TeamsPanel accountId="account" />
      </QueryClientProvider>,
    )
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  return host
}
it.each(['group', 'oneOnOne'])(
  'links only the selected %s chat to the current account',
  async (chatType) => {
    vi.mocked(api.get).mockImplementation(
      async (url) =>
        ({
          data: {
            data: String(url).includes('/discover')
              ? { items: [{ id: 'external', title: 'Client chat', chatType }], cursor: null }
              : String(url).includes('/connection')
                ? { configured: true, connected: true }
                : [],
          },
        }) as never,
    )
    vi.mocked(api.post).mockResolvedValue({ data: { data: { id: 'chat' } } })
    const host = await render()
    await act(async () => {
      Array.from(host.querySelectorAll('button'))
        .find((b) => b.textContent === 'Link Teams chat')!
        .click()
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(api.post).not.toHaveBeenCalled()
    expect(host.textContent).toContain('Client chat')
    expect(host.textContent).toContain(chatType === 'oneOnOne' ? 'One-to-one' : 'Group')
    await act(async () => {
      host.querySelector<HTMLInputElement>('input[type="radio"]')!.click()
    })
    await act(async () => {
      Array.from(host.querySelectorAll('button'))
        .find((b) => b.textContent === 'Link selected chat')!
        .click()
    })
    expect(api.post).toHaveBeenCalledWith('/microsoft-teams/chats', {
      accountId: 'account',
      chatId: 'external',
    })
  },
)
it('shows a recoverable load error instead of an empty chat list', async () => {
  vi.mocked(api.get).mockRejectedValue(new Error('offline'))
  const host = await render()
  expect(host.textContent).toContain('Could not load Teams chats')
  expect(host.textContent).toContain('Retry')
})

it.each([1, 2])('shows a chat switcher only when needed (%i linked chats)', async (count) => {
  vi.mocked(api.get).mockImplementation(
    async (url) =>
      ({
        data: {
          data: String(url).includes('/connection')
            ? { configured: true, connected: true }
            : Array.from({ length: count }, (_, index) => ({
                id: `chat-${index}`,
                title: `Group ${index + 1}`,
                messageCount: 10,
                connectedByMe: true,
              })),
        },
      }) as never,
  )
  const host = await render()
  expect(host.textContent).not.toContain('Teams group chats')
  expect(host.textContent).not.toContain('Read-only copies · sync every five minutes')
  expect(!!host.querySelector('aside[aria-label="Linked Teams chats"]')).toBe(count > 1)
  expect(host.querySelector('header')?.textContent).toContain('Link Teams chat')
  const actions = host.querySelector<HTMLButtonElement>('button[aria-label="Actions for Group 1"]')!
  expect(actions).not.toBeNull()
  if (count === 1) expect(host.querySelector('header')?.contains(actions)).toBe(true)
  await act(async () => actions.click())
  expect(host.textContent).toContain('Sync now')
  expect(host.textContent).toContain('Stop my sync source')
})
