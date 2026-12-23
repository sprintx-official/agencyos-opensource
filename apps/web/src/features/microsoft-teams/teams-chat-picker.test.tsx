// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '@/shared/lib/api'
import { TeamsChatPicker } from './teams-chat-picker'
vi.mock('@/shared/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn() },
  extractErrorMessage: (_: unknown, fallback: string) => fallback,
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: ReturnType<typeof createRoot>
let client: QueryClient
const group = { id: 'group', title: 'Project Alpha', chatType: 'group', webUrl: null }
const direct = { id: 'direct', title: 'Alex Client', chatType: 'oneOnOne', webUrl: null }
afterEach(() => {
  if (root) act(() => root.unmount())
  client?.clear()
  document.body.replaceChildren()
  vi.clearAllMocks()
})
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
}
async function render() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () =>
    root.render(
      <QueryClientProvider client={client}>
        <TeamsChatPicker destination={{ accountId: 'account' }} onClose={vi.fn()} />
      </QueryClientProvider>,
    ),
  )
  await flush()
  return host
}
async function search(host: HTMLElement, value: string) {
  const input = host.querySelector<HTMLInputElement>('input[type="search"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
it('automatically follows every page, including an empty intermediate page, and deduplicates results', async () => {
  vi.mocked(api.get).mockImplementation(
    async (_url, options) =>
      ({
        data: {
          data:
            options?.params?.cursor === 'page-2'
              ? { items: [], cursor: 'page-3' }
              : options?.params?.cursor === 'page-3'
                ? { items: [group, direct], cursor: null }
                : { items: [group], cursor: 'page-2' },
        },
      }) as never,
  )
  const host = await render()
  await flush()
  await flush()
  expect(api.get).toHaveBeenCalledTimes(3)
  expect(host.querySelectorAll('input[type="radio"]')).toHaveLength(2)
  expect(host.textContent).toContain('Alex Client')
  expect(host.textContent).toContain('2 chats loaded')
  expect(host.querySelector('select')).toBeNull()
})
it('searches chats, filters by kind, and links only the explicitly selected chat', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: { data: { items: [group, direct], cursor: null } } })
  vi.mocked(api.post).mockResolvedValue({ data: { data: { id: 'linked' } } })
  const host = await render()
  await search(host, 'alex')
  expect(host.querySelectorAll('input[type="radio"]')).toHaveLength(1)
  expect(host.textContent).toContain('Alex Client')
  expect(host.textContent).not.toContain('Project Alpha')
  await act(async () => host.querySelector<HTMLInputElement>('input[type="radio"]')!.click())
  expect(api.post).not.toHaveBeenCalled()
  await search(host, '')
  await act(async () =>
    Array.from(host.querySelectorAll('button'))
      .find((button) => button.textContent === 'Groups')!
      .click(),
  )
  expect(host.querySelectorAll('input[type="radio"]')).toHaveLength(1)
  expect(host.textContent).toContain('Selected: Alex Client')
  await act(async () =>
    Array.from(host.querySelectorAll('button'))
      .find((button) => button.textContent === 'Link selected chat')!
      .click(),
  )
  expect(api.post).toHaveBeenCalledWith('/microsoft-teams/chats', {
    accountId: 'account',
    chatId: 'direct',
  })
})
it('stops after a later-page failure, retains loaded chats, and resumes on Retry', async () => {
  let fail = true
  vi.mocked(api.get).mockImplementation(async (_url, options) => {
    if (options?.params?.cursor) {
      if (fail) throw new Error('offline')
      return { data: { data: { items: [direct], cursor: null } } } as never
    }
    return { data: { data: { items: [group], cursor: 'page-2' } } } as never
  })
  const host = await render()
  await flush()
  expect(api.get).toHaveBeenCalledTimes(2)
  expect(host.textContent).toContain('Project Alpha')
  expect(host.textContent).toContain('Could not load all Teams chats')
  await flush()
  expect(api.get).toHaveBeenCalledTimes(2)
  fail = false
  await act(async () =>
    Array.from(host.querySelectorAll('button'))
      .find((button) => button.textContent === 'Retry')!
      .click(),
  )
  await flush()
  expect(host.textContent).toContain('Alex Client')
  expect(api.get).toHaveBeenCalledTimes(3)
})
it('does not claim there are no matching chats while later pages are still loading', async () => {
  let complete!: (value: unknown) => void
  vi.mocked(api.get).mockImplementation(async (_url, options) =>
    options?.params?.cursor
      ? ((await new Promise((resolve) => {
          complete = resolve
        })) as never)
      : ({ data: { data: { items: [group], cursor: 'page-2' } } } as never),
  )
  const host = await render()
  await search(host, 'alex')
  expect(host.textContent).toContain('Still loading')
  expect(host.textContent).not.toContain('No matching chats found')
  await act(async () => complete({ data: { data: { items: [direct], cursor: null } } }))
  await flush()
  expect(host.textContent).toContain('Alex Client')
})

it('distinguishes same-named chats and confirms the exact selection', async () => {
  vi.mocked(api.get).mockResolvedValue({
    data: {
      data: {
        items: [
          { ...group, id: 'first-group', webUrl: 'https://teams.microsoft.com/l/chat/first' },
          { ...group, id: 'second-group', webUrl: 'https://teams.microsoft.com/l/chat/second' },
        ],
        cursor: null,
      },
    },
  })
  const host = await render()
  expect(host.textContent).toContain('first-group')
  expect(host.textContent).toContain('second-group')
  expect(host.querySelectorAll('a[target="_blank"]')).toHaveLength(2)
  await act(async () =>
    host.querySelector<HTMLInputElement>('input[value="second-group"]')!.click(),
  )
  expect(host.textContent).toContain('Selected: Project Alpha — second-group')
})
