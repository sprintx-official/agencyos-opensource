// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/shared/lib/auth'
import { useCommandPaletteSearch } from './use-command-palette-search'

const get = vi.hoisted(() => vi.fn())
vi.mock('@/shared/lib/api', () => ({ api: { get } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

async function search(role: 'OWNER' | 'BUILDER') {
  useAuthStore.setState({ user: { id: 'u1', role } as never })
  let result: ReturnType<typeof useCommandPaletteSearch> = { accounts: [], projects: [] }
  function Probe() {
    result = useCommandPaletteSearch('acme')
    return null
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <Probe />
      </QueryClientProvider>,
    )
  })
  await act(() => vi.waitFor(() => expect(result.projects).toHaveLength(1), { timeout: 2000 }))
  act(() => root.unmount())
  return result
}

describe('useCommandPaletteSearch', () => {
  beforeEach(() => {
    get.mockReset()
    get.mockResolvedValue({ data: { data: [{ id: '1', name: 'Acme' }] } })
  })

  it('reads accounts and projects from the list envelope', async () => {
    const result = await search('OWNER')
    expect(result.accounts.map((item) => item.label)).toEqual(['Acme'])
  })

  it('does not ask for accounts when the role cannot list them', async () => {
    const result = await search('BUILDER')
    expect(result.accounts).toEqual([])
    expect(get).not.toHaveBeenCalledWith('/accounts', expect.anything())
  })
})
