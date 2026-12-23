import { describe, expect, it } from 'vitest'
import type { DeliverableListRow } from '@agencyos/types'
import { PROJECT_DELIVERABLE_DEFAULT_SORT, sortDeliverables } from './sort-deliverables'

function row(id: string, overrides: Partial<DeliverableListRow> = {}): DeliverableListRow {
  return {
    id,
    projectId: 'project',
    name: id,
    description: null,
    status: 'IN_PROGRESS',
    billingType: 'FIXED',
    orderType: 'NEW',
    budget: null,
    tip: null,
    hourlyRate: null,
    budgetHours: null,
    salesChannelId: null,
    platformOrderId: null,
    startDate: null,
    endDate: null,
    realDeadline: null,
    internalDeadline: null,
    orderAcceptedOn: null,
    actualDeliveredOn: null,
    bookingMonth: null,
    order: 0,
    revisionCount: 0,
    clientRating: null,
    clientRatingUnavailable: false,
    completedAt: null,
    assignedToId: null,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
    trackedTaskHours: 0,
    project: { id: 'project', name: 'Project' },
    account: null,
    assignedTo: null,
    salesChannel: null,
    ...overrides,
  }
}

function relevant(rows: DeliverableListRow[]) {
  const { by, order } = PROJECT_DELIVERABLE_DEFAULT_SORT
  return sortDeliverables(rows, by, order).map((item) => item.id)
}

describe('project deliverable relevance', () => {
  it('puts active work ahead of pending, on-hold and historical work', () => {
    expect(
      relevant([
        row('completed', { status: 'COMPLETED', realDeadline: '2026-05-08' }),
        row('cancelled', { status: 'CANCELLED', realDeadline: '2026-04-08' }),
        row('held', { status: 'ON_HOLD', realDeadline: '2026-06-08' }),
        row('pending', { status: 'PENDING', realDeadline: '2026-07-08' }),
        row('mobile', { internalDeadline: '2026-11-01' }),
        row('week-41', { internalDeadline: '2026-10-09' }),
        row('review', { status: 'IN_REVIEW', internalDeadline: '2026-10-08' }),
      ]),
    ).toEqual(['review', 'week-41', 'mobile', 'pending', 'held', 'completed', 'cancelled'])
  })

  it('uses internal deadlines before real deadlines and keeps undated work last', () => {
    expect(
      relevant([
        row('undated'),
        row('fallback', { realDeadline: '2026-10-10' }),
        row('internal', { internalDeadline: '2026-10-09', realDeadline: '2026-12-01' }),
        row('overdue', { internalDeadline: '2026-10-07' }),
      ]),
    ).toEqual(['overdue', 'internal', 'fallback', 'undated'])
  })

  it('puts the most recently completed or cancelled work first in history', () => {
    expect(
      relevant([
        row('old', { status: 'COMPLETED', completedAt: '2026-05-01' }),
        row('recent', {
          status: 'COMPLETED',
          completedAt: '2026-10-07',
          realDeadline: '2026-04-01',
        }),
        row('delivered', { status: 'COMPLETED', actualDeliveredOn: '2026-10-06' }),
        row('cancelled', { status: 'CANCELLED', realDeadline: '2026-10-05' }),
        row('created', { status: 'COMPLETED', createdAt: '2026-10-04' }),
      ]),
    ).toEqual(['recent', 'delivered', 'cancelled', 'created', 'old'])
  })

  it('breaks equal deadline ties by newest creation date then ID without mutating input', () => {
    const rows = [row('z'), row('a'), row('new', { createdAt: '2026-10-02' })]
    expect(relevant(rows)).toEqual(['new', 'a', 'z'])
    expect(rows.map((item) => item.id)).toEqual(['z', 'a', 'new'])
  })

  it('preserves explicit column sorting and keeps missing dates last in both directions', () => {
    const rows = [
      row('active', { realDeadline: '2026-10-09' }),
      row('old', { status: 'COMPLETED', realDeadline: '2026-05-01' }),
      row('undated'),
    ]
    expect(sortDeliverables(rows, 'realDeadline', 'asc').map((item) => item.id)).toEqual([
      'old',
      'active',
      'undated',
    ])
    expect(sortDeliverables(rows, 'realDeadline', 'desc').map((item) => item.id)).toEqual([
      'active',
      'old',
      'undated',
    ])
  })
})
