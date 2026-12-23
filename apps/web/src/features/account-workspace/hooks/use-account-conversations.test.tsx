// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import { api } from '@/shared/lib/api'
import { buildAccountTabs } from '../account-tabs'
import { useAccountConversations } from './use-account-conversations'
vi.mock('@/shared/lib/api', () => ({ api: { get: vi.fn() } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
it('puts multiple linked account and project Teams chats beside other imported chat tabs', async () => {
  vi.mocked(api.get).mockImplementation(
    async (url) =>
      ({
        data: {
          data: String(url).includes('microsoft-teams')
            ? [
                {
                  id: 'one',
                  title: 'Client group',
                  accountId: 'account',
                  projectId: null,
                  platform: 'TEAMS',
                  messageCount: 2,
                },
                {
                  id: 'two',
                  title: 'Project group',
                  accountId: 'account',
                  projectId: 'project',
                  project: { id: 'project', name: 'Project', status: 'ACTIVE' },
                  messageCount: 4,
                },
              ]
            : [
                {
                  id: 'fiverr',
                  type: 'IMPORTED',
                  title: 'Fiverr',
                  platform: 'FIVERR',
                  createdAt: '2026-01-01',
                },
              ],
        },
      }) as never,
  )
  let tabs: ReturnType<typeof buildAccountTabs> = []
  function Probe() {
    const query = useAccountConversations('account')
    tabs = buildAccountTabs(query.data ?? [])
    return null
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const root = createRoot(document.createElement('div'))
  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Probe />
        </QueryClientProvider>,
      ),
    )
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    const external = tabs.filter((tab) => tab.kind === 'conversation' && tab.scope === 'external')
    expect(external.map((tab) => tab.id).sort()).toEqual(['fiverr', 'teams:one', 'teams:two'])
    expect(external.map((tab) => tab.label)).toContain('Project group')
    expect(api.get).toHaveBeenCalledWith('/microsoft-teams/chats', {
      params: { accountId: 'account' },
    })
  } finally {
    act(() => root.unmount())
    client.clear()
  }
})
it('keeps existing imports visible when Teams fails', async () => {
  vi.mocked(api.get).mockImplementation(async (url) => {
    if (String(url).includes('microsoft-teams')) throw new Error('Teams unavailable')
    return { data: { data: [{ id: 'fiverr', type: 'IMPORTED', title: 'Fiverr' }] } } as never
  })
  let result: ReturnType<typeof useAccountConversations> | undefined
  function Probe() {
    result = useAccountConversations('account')
    return null
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const root = createRoot(document.createElement('div'))
  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Probe />
        </QueryClientProvider>,
      ),
    )
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    expect(result?.data.map((conversation) => conversation.id)).toEqual(['fiverr'])
    expect(result?.teamsError).toBe(true)
  } finally {
    act(() => root.unmount())
    client.clear()
  }
})
