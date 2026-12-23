// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  filterBarProps: vi.fn(),
}))

vi.mock('react-router', () => ({ useNavigate: () => vi.fn() }))

vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: () => ({ user: { id: 'user-1', role: 'ADMIN' } }),
}))

vi.mock('../hooks/use-docs', () => ({
  useDocsInfiniteList: () => ({
    data: { pages: [{ data: [], meta: { total: 0 } }] },
    isLoading: false,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
  }),
  useDoc: () => ({ data: undefined }),
  useCreateDoc: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateDoc: () => ({ mutate: vi.fn() }),
  useDeleteDoc: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('../hooks/use-doc-tags', () => ({ useDocTags: () => ({ data: [] }) }))

vi.mock('./docs-filter-bar', () => ({
  DocsFilterBar: (props: Record<string, unknown>) => {
    mocks.filterBarProps(props)
    return <div>filter bar</div>
  },
}))

vi.mock('./docs-import-drawer', () => ({
  DocsImportDrawer: () => <div data-testid="import-drawer" />,
}))
vi.mock('./doc-share-dialog', () => ({ DocShareDialog: () => null }))
vi.mock('./docs-grid-view', () => ({ DocsGridView: () => <div>grid</div> }))
vi.mock('./docs-table-view', () => ({ DocsTableView: () => <div>table</div> }))

import { DocsListPage } from './docs-list-page'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => vi.clearAllMocks())

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(node))
  return container
}

function hiddenMenus() {
  const props = mocks.filterBarProps.mock.calls.at(-1)?.[0] as Record<string, unknown>
  return props.hiddenMenus as string[]
}

describe('DocsListPage', () => {
  it('offers both the client and project filters on the standalone docs page', () => {
    render(<DocsListPage />)

    expect(hiddenMenus()).toEqual([])
  })

  it('hides the client and project filters in an embedded entity tab', () => {
    render(<DocsListPage embedded projectId="project-1" />)

    expect(hiddenMenus()).toEqual(['client', 'project'])
  })

  it('hides both filters for an account tab as well', () => {
    render(<DocsListPage embedded accountId="account-7" />)

    expect(hiddenMenus()).toEqual(['client', 'project'])
  })

  it('drops the page heading and import action when embedded', () => {
    const standalone = render(<DocsListPage />)
    expect(standalone.querySelector('h1')?.textContent).toBe('Docs')
    expect(standalone.textContent).toContain('Import')

    const embedded = render(<DocsListPage embedded projectId="project-1" />)
    expect(embedded.querySelector('h1')).toBeNull()
    expect(embedded.textContent).not.toContain('Import')
  })

  it('does not mount the import drawer when its trigger is hidden', () => {
    const standalone = render(<DocsListPage />)
    expect(standalone.querySelector('[data-testid="import-drawer"]')).not.toBeNull()

    const embedded = render(<DocsListPage embedded projectId="project-1" />)
    expect(embedded.querySelector('[data-testid="import-drawer"]')).toBeNull()
  })
})
