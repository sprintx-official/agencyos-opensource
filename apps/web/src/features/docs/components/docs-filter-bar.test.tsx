// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/lib/api', () => ({
  api: { get: vi.fn(() => Promise.resolve({ data: { data: [] } })) },
}))

import { DocsFilterBar } from './docs-filter-bar'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => vi.clearAllMocks())

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<QueryClientProvider client={client}>{node}</QueryClientProvider>))
  return container
}

function labels(container: HTMLElement) {
  return [...container.querySelectorAll('button')].map((b) => b.textContent?.trim())
}

describe('DocsFilterBar hiddenMenus', () => {
  it('renders every menu by default', () => {
    const container = render(
      <DocsFilterBar filter={{}} setFilter={vi.fn()} clear={vi.fn()} tags={[]} />,
    )

    expect(labels(container)).toEqual(
      expect.arrayContaining(['Client', 'Project', 'Tags', 'Created by', 'Pinned']),
    )
  })

  it('hides the locked dimension so it cannot be re-filtered', () => {
    const container = render(
      <DocsFilterBar
        filter={{}}
        setFilter={vi.fn()}
        clear={vi.fn()}
        tags={[]}
        hiddenMenus={['project']}
      />,
    )

    const rendered = labels(container)
    expect(rendered).not.toContain('Project')
    expect(rendered).toEqual(expect.arrayContaining(['Client', 'Tags', 'Created by', 'Pinned']))
  })

  it('ignores a hidden dimension when deciding whether filters are active', () => {
    const container = render(
      <DocsFilterBar
        filter={{ projectId: 'project-1' }}
        setFilter={vi.fn()}
        clear={vi.fn()}
        tags={[]}
        hiddenMenus={['project']}
      />,
    )

    expect(labels(container)).not.toContain('Clear')
  })
})
