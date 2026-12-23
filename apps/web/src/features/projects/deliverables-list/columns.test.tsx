// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import type { CellContext } from '@tanstack/react-table'
import { describe, expect, it, vi } from 'vitest'
import type { DeliverableListRow } from '@agencyos/types'
import { buildDeliverableColumns } from './columns'
import { DELIVERABLE_COLUMN_DEFAULT_ORDER } from './column-meta'

describe('deliverable columns', () => {
  it('shows task-tracked hours in the default-visible Budget Used column', () => {
    const columns = buildDeliverableColumns({
      onFieldUpdate: vi.fn(),
      getUsers: () => [],
    })
    const column = columns.find((candidate) => candidate.id === 'budgetUsed')

    expect(column).toBeDefined()
    expect(column?.meta?.defaultVisible).toBe(true)
    expect(DELIVERABLE_COLUMN_DEFAULT_ORDER).toContain('budgetUsed')
    expect(typeof column?.cell).toBe('function')

    const row = { trackedTaskHours: 1.75 } as unknown as DeliverableListRow
    const content = (column?.cell as (ctx: CellContext<DeliverableListRow, unknown>) => unknown)({
      row: { original: row },
    } as CellContext<DeliverableListRow, unknown>)

    expect(renderToStaticMarkup(content as React.ReactNode)).toContain('01:45')
  })
})
