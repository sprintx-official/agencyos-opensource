// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { useAccountsListQuery, useProjectsListQuery } from '@/features/tasks/hooks/use-task-queries'
import { useBlockerAccounts, useBlockerProjects } from './use-blockers'

vi.mock('@/shared/lib/api', () => ({
  api: { get: vi.fn(async () => ({ data: { data: [{ id: '1', name: 'One' }] } })) },
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

async function load(client: QueryClient, useQueries: () => Array<{ data: unknown }>) {
  let latest: unknown[] = []
  function Probe() {
    latest = useQueries().map((query) => query.data)
    return null
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    )
  })
  await act(() => vi.waitFor(() => expect(latest.every((data) => data !== undefined)).toBe(true)))
  act(() => root.unmount())
  return latest
}

describe('blocker lookups after the tasks page', () => {
  it('does not reuse the differently shaped task caches', async () => {
    const client = new QueryClient()
    await load(client, () => [useProjectsListQuery(), useAccountsListQuery()])

    const lookups = await load(client, () => [useBlockerProjects(), useBlockerAccounts()])

    for (const data of lookups) expect(Array.isArray(data)).toBe(true)
  })
})
