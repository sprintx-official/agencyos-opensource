import { describe, expect, it } from 'vitest'
import type { BulkBenchPreview, BulkBenchPreviewRow } from '@agencyos/types'
import {
  buildBulkBenchTable,
  buildBulkBenchConfirmRows,
  bulkBenchActionsForRole,
  canReviewBenchRow,
  reconcileBulkBenchSelection,
  setBulkBenchRowHours,
  shiftBulkBenchAnchor,
  summarizeBulkBenchSelection,
  summarizeBulkBenchPerson,
  toggleBulkBenchCell,
} from './bulk-bench-state'
import type { BulkBenchSelection } from './bulk-bench-state'
import { formatDuration } from './components/duration-fields'

function row(overrides: Partial<BulkBenchPreviewRow> = {}): BulkBenchPreviewRow {
  return {
    key: 'user-1:2026-07-27',
    user: {
      id: 'user-1',
      firstName: 'Builder',
      lastName: 'One',
      avatarUrl: null,
      role: 'BUILDER',
      status: 'ACTIVE',
    },
    date: '2026-07-27',
    requestId: null,
    expectedHours: 8,
    approvedWorkHours: 3.73,
    approvedLeaveHours: 0,
    approvedBenchHours: 0,
    pendingBenchHours: 0,
    remainingHours: 4.27,
    proposedHours: 4.27,
    reason: null,
    note: null,
    eligible: true,
    skipReason: null,
    ...overrides,
  }
}

function preview(rows: BulkBenchPreviewRow[]): BulkBenchPreview {
  return {
    action: 'ADD',
    periodStart: '2026-07-27',
    periodEnd: '2026-08-02',
    rows,
    totals: {
      people: 1,
      eligibleRows: rows.filter((item) => item.eligible).length,
      skippedRows: rows.filter((item) => !item.eligible).length,
      proposedHours: 4.27,
    },
  }
}

function initializeBulkBenchSelection(data: BulkBenchPreview): BulkBenchSelection {
  return {
    selectedKeys: [],
    hoursByKey: Object.fromEntries(
      data.rows.filter((r) => r.eligible).map((r) => [r.key, r.proposedHours]),
    ),
    activeKey: null,
  }
}

describe('bulk bench selection', () => {
  it('selects an eligible add cell and makes it active without mutating prior state', () => {
    const item = row()
    const state = initializeBulkBenchSelection(preview([row()]))
    const next = toggleBulkBenchCell(state, [item], 'ADD')

    expect(next.selectedKeys).toEqual(['user-1:2026-07-27'])
    expect(next.activeKey).toBe('user-1:2026-07-27')
    expect(state.selectedKeys).toEqual([])
  })

  it('does not select disabled add cells or approval rows without a request', () => {
    const state = initializeBulkBenchSelection(preview([]))
    const disabled = row({ eligible: false, skipReason: 'Non-working day' })

    expect(toggleBulkBenchCell(state, [disabled], 'ADD')).toEqual(state)
    expect(toggleBulkBenchCell(state, [row()], 'APPROVE')).toEqual(state)
  })

  it('selects every eligible pending request in one approval date cell', () => {
    const requests = [
      row({ key: 'request-1', requestId: 'request-1', proposedHours: 2 }),
      row({ key: 'request-2', requestId: 'request-2', proposedHours: 1.73 }),
    ]
    const state = initializeBulkBenchSelection({ ...preview(requests), action: 'APPROVE' })

    expect(toggleBulkBenchCell(state, requests, 'APPROVE')).toMatchObject({
      selectedKeys: ['request-1', 'request-2'],
      activeKey: null,
    })
  })

  it('clamps edited hours to the rows current remaining capacity', () => {
    const rows = [row()]
    const state = toggleBulkBenchCell(initializeBulkBenchSelection(preview(rows)), rows, 'ADD')

    expect(
      setBulkBenchRowHours(state, 'user-1:2026-07-27', 5, rows).hoursByKey['user-1:2026-07-27'],
    ).toBe(4.27)
  })

  it('summarizes selected people, rows, and exact hours', () => {
    const rows = [
      row(),
      row({
        key: 'user-2:2026-07-27',
        user: {
          id: 'user-2',
          firstName: 'Builder',
          lastName: 'Two',
          avatarUrl: null,
          role: 'BUILDER',
          status: 'ACTIVE',
        },
        proposedHours: 1.5,
        remainingHours: 1.5,
      }),
    ]
    const initial = initializeBulkBenchSelection(preview(rows))
    const state = toggleBulkBenchCell(
      toggleBulkBenchCell(initial, [rows[0]], 'ADD'),
      [rows[1]],
      'ADD',
    )

    expect(summarizeBulkBenchSelection(state, rows)).toEqual({
      people: 2,
      rows: 2,
      hours: 5.77,
    })
  })

  it('does not count a selected row whose duration was reduced to zero', () => {
    const rows = [row()]
    const state = setBulkBenchRowHours(
      toggleBulkBenchCell(initializeBulkBenchSelection(preview(rows)), rows, 'ADD'),
      rows[0].key,
      0,
      rows,
    )

    expect(summarizeBulkBenchSelection(state, rows)).toEqual({
      people: 0,
      rows: 0,
      hours: 0,
    })
    expect(buildBulkBenchConfirmRows('ADD', state, rows)).toEqual([])
  })

  it('updates one selected date without changing another and preserves exact minutes', () => {
    const rows = [row(), row({ key: 'user-1:2026-07-28', date: '2026-07-28', proposedHours: 2 })]
    const selected = toggleBulkBenchCell(
      toggleBulkBenchCell(initializeBulkBenchSelection(preview(rows)), [rows[0]], 'ADD'),
      [rows[1]],
      'ADD',
    )
    const edited = setBulkBenchRowHours(selected, rows[0].key, 3.73, rows)

    expect(edited.hoursByKey).toEqual({
      'user-1:2026-07-27': 3.73,
      'user-1:2026-07-28': 2,
    })
    expect(formatDuration(summarizeBulkBenchSelection(edited, rows).hours)).toBe('5h 44m')
  })

  it('drops stale selections and clamps retained edits after preview refresh', () => {
    const rows = [row(), row({ key: 'user-1:2026-07-28', date: '2026-07-28', proposedHours: 2 })]
    const selected = toggleBulkBenchCell(
      toggleBulkBenchCell(initializeBulkBenchSelection(preview(rows)), [rows[0]], 'ADD'),
      [rows[1]],
      'ADD',
    )
    const edited = setBulkBenchRowHours(selected, rows[0].key, 4, rows)
    const refreshed = [
      row({ remainingHours: 3, proposedHours: 3 }),
      row({
        key: 'user-1:2026-07-29',
        date: '2026-07-29',
        proposedHours: 1,
        remainingHours: 1,
      }),
    ]

    expect(reconcileBulkBenchSelection(edited, preview(refreshed))).toEqual({
      selectedKeys: ['user-1:2026-07-27'],
      hoursByKey: {
        'user-1:2026-07-27': 3,
        'user-1:2026-07-29': 1,
      },
      activeKey: 'user-1:2026-07-27',
    })
  })
})

describe('buildBulkBenchTable', () => {
  it('aligns every person to the full preview date range', () => {
    const data = preview([row(), row({ key: 'user-1:2026-07-29', date: '2026-07-29' })])
    const table = buildBulkBenchTable(data)

    expect(table.dates).toEqual([
      '2026-07-27',
      '2026-07-28',
      '2026-07-29',
      '2026-07-30',
      '2026-07-31',
      '2026-08-01',
      '2026-08-02',
    ])
    expect(table.rows[0].cells[1]).toEqual({ date: '2026-07-28', rows: [] })
  })

  it('preserves person order and groups multiple requests into one date cell', () => {
    const secondUser = {
      id: 'user-2',
      firstName: 'Builder',
      lastName: 'Two',
      avatarUrl: null,
      role: 'BUILDER' as const,
      status: 'ACTIVE' as const,
    }
    const data = {
      ...preview([
        row({ user: secondUser }),
        row({ key: 'request-1', requestId: 'request-1' }),
        row({ key: 'request-2', requestId: 'request-2' }),
      ]),
      action: 'APPROVE' as const,
    }
    const table = buildBulkBenchTable(data)

    expect(table.rows.map((item) => item.user.id)).toEqual(['user-2', 'user-1'])
    expect(table.rows[1].cells[0].rows.map((item) => item.key)).toEqual(['request-1', 'request-2'])
  })

  it('summarizes one persons selected request count and duration', () => {
    const requests = [
      row({ key: 'request-1', requestId: 'request-1', proposedHours: 2 }),
      row({ key: 'request-2', requestId: 'request-2', proposedHours: 1.73 }),
    ]
    const state = toggleBulkBenchCell(
      initializeBulkBenchSelection({ ...preview(requests), action: 'APPROVE' }),
      requests,
      'APPROVE',
    )

    expect(summarizeBulkBenchPerson('user-1', state, requests)).toEqual({
      rows: 2,
      hours: 3.73,
    })
  })
})

describe('bulkBenchActionsForRole', () => {
  it('shows self declaration only to a Team Lead entry point', () => {
    expect(bulkBenchActionsForRole('BUILDER', true)).toEqual(['DECLARE_SELF', 'ADD', 'APPROVE'])
    expect(bulkBenchActionsForRole('HR', false)).toEqual(['ADD', 'APPROVE'])
    expect(bulkBenchActionsForRole('OWNER', false)).toEqual(['ADD', 'APPROVE'])
    expect(bulkBenchActionsForRole('BUILDER', false)).toEqual([])
  })
})

describe('shiftBulkBenchAnchor', () => {
  it('moves weekly anchors by seven calendar days', () => {
    expect(shiftBulkBenchAnchor('2026-07-27', 'WEEK', 1)).toBe('2026-08-03')
    expect(shiftBulkBenchAnchor('2026-07-27', 'WEEK', -1)).toBe('2026-07-20')
  })

  it('clamps month navigation to the target months final day', () => {
    expect(shiftBulkBenchAnchor('2026-01-31', 'MONTH', 1)).toBe('2026-02-28')
    expect(shiftBulkBenchAnchor('2024-01-31', 'MONTH', 1)).toBe('2024-02-29')
    expect(shiftBulkBenchAnchor('2026-03-31', 'MONTH', -1)).toBe('2026-02-28')
  })
})

describe('canReviewBenchRow', () => {
  it('prevents the reviewer from acting on their own daily request', () => {
    expect(canReviewBenchRow('lead-1', 'lead-1')).toBe(false)
    expect(canReviewBenchRow('lead-1', 'member-1')).toBe(true)
  })
})

describe('buildBulkBenchConfirmRows', () => {
  it('builds daily rows for add and request rows for approval', () => {
    const daily = row()
    const approval = row({
      key: 'request-1',
      requestId: 'request-1',
      proposedHours: 2,
      remainingHours: 2,
    })

    expect(
      buildBulkBenchConfirmRows(
        'ADD',
        toggleBulkBenchCell(initializeBulkBenchSelection(preview([daily])), [daily], 'ADD'),
        [daily],
      ),
    ).toEqual([{ userId: 'user-1', date: '2026-07-27', hours: 4.27 }])
    expect(
      buildBulkBenchConfirmRows(
        'APPROVE',
        toggleBulkBenchCell(
          initializeBulkBenchSelection({ ...preview([approval]), action: 'APPROVE' }),
          [approval],
          'APPROVE',
        ),
        [approval],
      ),
    ).toEqual([{ requestId: 'request-1' }])
  })
})
