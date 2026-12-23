// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { OpportunityInfo } from '../../types'
import { OpportunityTable } from './opportunity-table'

vi.mock('./column-registry', () => ({
  buildOpportunityColumns: () => [
    {
      id: 'title',
      accessorKey: 'title',
      header: 'Title',
      meta: { label: 'Title' },
    },
  ],
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  localStorage.clear()
})

describe('OpportunityTable', () => {
  it('opens the opportunity detail when a list row is clicked', () => {
    const opportunity = { id: 'opportunity-1', title: 'Website redesign' } as OpportunityInfo
    const onOpenDetail = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(['user-view-preferences', 'opportunities.list'], null)

    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <OpportunityTable
            opportunities={[opportunity]}
            isLoading={false}
            onFieldUpdate={vi.fn()}
            onStatusChange={vi.fn()}
            onDelete={vi.fn()}
            onOpenDetail={onOpenDetail}
            bdUsers={[]}
            accounts={[]}
            sort="createdAt"
            order="desc"
            onSort={vi.fn()}
          />
        </QueryClientProvider>,
      )
    })

    const row = container.querySelector<HTMLElement>('.group\\/row')
    expect(row).not.toBeNull()
    act(() => row?.click())

    expect(onOpenDetail).toHaveBeenCalledOnce()
    expect(onOpenDetail).toHaveBeenCalledWith(opportunity)
  })
})
