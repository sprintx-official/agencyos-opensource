// @vitest-environment jsdom
import { act, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CandidateDTO } from '../../types'
import { CANDIDATE_COLUMN_DEFAULT_ORDER } from './table/column-types'

let dataTableProps: Record<string, unknown> | null = null

vi.mock('@/shared/components/list-kit', () => ({
  DataTable: (props: Record<string, unknown>) => {
    dataTableProps = props
    return <div data-testid="candidate-data-table" />
  },
}))

import { CandidatesListTable } from './candidates-list-table'

const candidate = {
  id: 'candidate-1',
  name: 'Ali Kerr',
  status: 'NEW_APPLICANTS',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
} as CandidateDTO

interface TestProps {
  candidates: CandidateDTO[]
  jobOpenings: []
  isLoading: boolean
  canManage: boolean
  sort: { by: 'createdAt'; order: 'desc' }
  onSortChange: (sort: { by: 'createdAt'; order: 'asc' | 'desc' }) => void
  onFieldUpdate: (id: string, data: Record<string, unknown>) => Promise<void>
  onOpen: (candidate: CandidateDTO) => void
  onEdit: (candidate: CandidateDTO) => void
  onDelete: (candidate: CandidateDTO) => void
}

const CandidateTable = CandidatesListTable as ComponentType<TestProps>

function props(overrides: Partial<TestProps> = {}): TestProps {
  return {
    candidates: [candidate],
    jobOpenings: [],
    isLoading: false,
    canManage: true,
    sort: { by: 'createdAt', order: 'desc' },
    onSortChange: vi.fn(),
    onFieldUpdate: vi.fn().mockResolvedValue(undefined),
    onOpen: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  }
}

afterEach(() => {
  dataTableProps = null
  document.body.innerHTML = ''
})

describe('CandidatesListTable', () => {
  it('configures the shared table for candidate preferences and interactions', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    const input = props()
    act(() => root.render(<CandidateTable {...input} />))

    expect(dataTableProps).not.toBeNull()
    expect(dataTableProps?.columnPreferences).toEqual({
      viewKey: 'hiring.candidates.list',
      defaultOrder: CANDIDATE_COLUMN_DEFAULT_ORDER,
    })
    expect(dataTableProps?.emptyMessage).toBe('No candidates found')
    expect(dataTableProps?.emptySubMessage).toBe('Adjust your filters or add a candidate.')
    expect(dataTableProps?.onRowClick).toBe(input.onOpen)
    expect(dataTableProps?.renderRowContextMenu).toEqual(expect.any(Function))
    expect(dataTableProps?.sort).toEqual({
      by: 'createdAt',
      order: 'desc',
      onSort: expect.any(Function),
    })
    act(() => root.unmount())
  })

  it('keeps column definitions stable while callbacks and lookup data change', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => root.render(<CandidateTable {...props()} />))
    const firstColumns = dataTableProps?.columns

    act(() =>
      root.render(
        <CandidateTable
          {...props({ onOpen: vi.fn(), onFieldUpdate: vi.fn().mockResolvedValue(undefined) })}
        />,
      ),
    )

    expect(dataTableProps?.columns).toBe(firstColumns)
    act(() => root.unmount())
  })
})
