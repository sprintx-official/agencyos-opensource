// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useImportTeamMembers } from './use-import-team-members'
import type { TeamMemberOption } from '../types'

const get = vi.hoisted(() => vi.fn())
vi.mock('@/shared/lib/api', () => ({ api: { get } }))

let root: Root | undefined
let container: HTMLDivElement | undefined
let client: QueryClient | undefined

afterEach(async () => {
  if (root) await act(() => root!.unmount())
  container?.remove()
  client?.clear()
  vi.clearAllMocks()
})

describe('import user loading', () => {
  it('requests every status and retains clients, builders, HR and inactive people', async () => {
    const users: TeamMemberOption[] = [
      { id: 'former', firstName: 'Former', lastName: 'Owner', role: 'OWNER', status: 'INACTIVE' },
      { id: 'hr', firstName: 'Human', lastName: 'Resources', role: 'HR', status: 'ACTIVE' },
      {
        id: 'builder',
        firstName: 'Current',
        lastName: 'Builder',
        role: 'BUILDER',
        status: 'ACTIVE',
      },
      { id: 'client', firstName: 'Current', lastName: 'Client', role: 'CLIENT', status: 'ACTIVE' },
    ]
    get.mockResolvedValue({ data: { data: users } })
    let result: TeamMemberOption[] | undefined
    function Probe() {
      result = useImportTeamMembers().data
      return null
    }
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () =>
      root!.render(
        <QueryClientProvider client={client!}>
          <Probe />
        </QueryClientProvider>,
      ),
    )
    await vi.waitFor(async () => {
      await act(async () => undefined)
      expect(result?.map(({ id }) => id)).toEqual(['client', 'builder', 'hr', 'former'])
    })
    expect(get).toHaveBeenCalledWith('/users')
  })
})
