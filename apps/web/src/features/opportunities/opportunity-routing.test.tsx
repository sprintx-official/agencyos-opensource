// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({
  api: { get: mocks.get, put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: () => ({ user: { id: 'user-1', role: 'OWNER' } }),
}))
vi.mock('./hooks/use-opportunity-filters', () => ({
  useOpportunityFilters: () => ({
    filter: {},
    setFilter: vi.fn(),
    clear: vi.fn(),
    isActive: false,
  }),
}))
vi.mock('./hooks/use-pipeline-opportunities', () => ({
  usePipelineOpportunities: () => ({
    columns: [],
    allOpportunities: [],
    isLoading: false,
    isError: false,
  }),
}))
vi.mock('./components/filter-bar', () => ({ FilterBar: () => null }))
vi.mock('./components/view-toggle', () => ({ ViewToggle: () => null }))
vi.mock('./components/opportunity-list-view', () => ({
  OpportunityListView: ({ onOpenDetail }: { onOpenDetail: (value: { id: string }) => void }) => (
    <button onClick={() => onOpenDetail({ id: 'opportunity-1' })}>Open opportunity</button>
  ),
}))
vi.mock('./components/opportunity-form-dialog', () => ({ OpportunityFormDialog: () => null }))
vi.mock('./components/opportunity-context-menu', () => ({ OpportunityContextMenu: () => null }))
vi.mock('./components/lost-reason-dialog', () => ({ LostReasonDialog: () => null }))

import { Opportunities } from './index'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  mocks.get.mockImplementation((path: string) => {
    if (path === '/opportunities') {
      return Promise.resolve({ data: { data: [], pagination: { total: 0 } } })
    }
    return Promise.resolve({ data: { data: [] } })
  })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('opportunity workspace routing', () => {
  it('opens details through the canonical path with the workspace as background', async () => {
    const container = await renderWorkspace()

    const openButton = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Open opportunity',
    )
    await act(async () => openButton?.click())

    const probe = container.querySelector('[data-path]')
    expect(probe?.getAttribute('data-path')).toBe('/opportunities/opportunity-1')
    expect(probe?.getAttribute('data-search')).toBe('')
    expect(probe?.getAttribute('data-background')).toBe('/opportunities')
  })
})

function LocationProbe() {
  const location = useLocation()
  const background = (location.state as { backgroundLocation?: { pathname?: string } } | null)
    ?.backgroundLocation
  return (
    <div
      data-path={location.pathname}
      data-search={location.search}
      data-background={background?.pathname ?? ''}
    />
  )
}

async function renderWorkspace(entry = '/opportunities') {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[entry]}>
          <LocationProbe />
          <Routes>
            <Route path="/opportunities" element={<Opportunities />} />
            <Route path="/opportunities/:opportunityId" element={<div />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  return container
}
