import { describe, expect, it } from 'vitest'
import type { BenchRequestDTO, WorkDayStatusDTO } from '@agencyos/types'
import {
  buildAddPreviewRow,
  buildApprovalPreviewRow,
  summarizeBulkBenchPreview,
} from './work-status-bulk-preview.service'

const user = {
  id: 'user-1',
  firstName: 'Builder',
  lastName: 'One',
  avatarUrl: null,
  role: 'BUILDER' as const,
  status: 'ACTIVE' as const,
}

function request(overrides: Partial<BenchRequestDTO> = {}): BenchRequestDTO {
  return {
    id: 'request-1',
    userId: user.id,
    date: '2026-07-27',
    hours: 1,
    reason: 'BLOCKED',
    note: null,
    status: 'PENDING',
    reviewedAt: null,
    reviewNote: null,
    ...overrides,
  }
}

function status(overrides: Partial<WorkDayStatusDTO> = {}): WorkDayStatusDTO {
  return {
    id: 'status-1',
    userId: user.id,
    date: '2026-07-27',
    expectedHours: 8,
    approvedWorkHours: 3.73,
    approvedBenchHours: 0,
    approvedLeaveHours: 0,
    missingHours: 4.27,
    status: 'MISSING',
    reviewStatus: 'PENDING',
    benchRequests: [],
    ...overrides,
  }
}

describe('buildAddPreviewRow', () => {
  it('proposes the exact remaining daily capacity', () => {
    expect(buildAddPreviewRow(user, status(), '2026-07-27')).toMatchObject({
      key: 'user-1:2026-07-27',
      remainingHours: 4.27,
      proposedHours: 4.27,
      eligible: true,
      skipReason: null,
    })
  })

  it('subtracts pending requests from the proposal', () => {
    expect(
      buildAddPreviewRow(user, status({ benchRequests: [request({ hours: 1 })] }), '2026-07-27'),
    ).toMatchObject({
      pendingBenchHours: 1,
      remainingHours: 3.27,
      proposedHours: 3.27,
    })
  })

  it('explains future, non-working, leave, and overridden skips', () => {
    expect(buildAddPreviewRow(user, status(), '2026-07-26').skipReason).toBe('Future date')
    expect(
      buildAddPreviewRow(
        user,
        status({ expectedHours: 0, missingHours: 0, reviewStatus: 'NOT_REQUIRED' }),
        '2026-07-27',
      ).skipReason,
    ).toBe('Non-working day')
    expect(
      buildAddPreviewRow(user, status({ approvedLeaveHours: 8, missingHours: 0 }), '2026-07-27')
        .skipReason,
    ).toBe('Full-day leave')
    expect(
      buildAddPreviewRow(
        user,
        status({ reviewStatus: 'OVERRIDDEN', status: 'OVERRIDDEN' }),
        '2026-07-27',
      ).skipReason,
    ).toBe('This work day was overridden')
  })
})

describe('buildApprovalPreviewRow', () => {
  it('excludes the current request when calculating approval capacity', () => {
    const pending = request({ hours: 4.27 })
    const row = buildApprovalPreviewRow(
      user,
      status({ benchRequests: [pending] }),
      pending,
      true,
      '2026-07-27',
    )

    expect(row).toMatchObject({
      requestId: pending.id,
      remainingHours: 4.27,
      proposedHours: 4.27,
      eligible: true,
    })
  })

  it('disables self approval with the policy message', () => {
    const pending = request()

    expect(
      buildApprovalPreviewRow(
        user,
        status({ benchRequests: [pending] }),
        pending,
        false,
        '2026-07-27',
      ),
    ).toMatchObject({
      eligible: false,
      skipReason: 'You cannot approve your own bench request',
    })
  })
})

describe('summarizeBulkBenchPreview', () => {
  it('counts unique people, eligible rows, skips, and proposed hours', () => {
    const eligible = buildAddPreviewRow(user, status(), '2026-07-27')
    const skipped = buildAddPreviewRow(
      { ...user, id: 'user-2' },
      status({ id: 'status-2', userId: 'user-2', expectedHours: 0, missingHours: 0 }),
      '2026-07-27',
    )

    expect(summarizeBulkBenchPreview([eligible, skipped])).toEqual({
      people: 2,
      eligibleRows: 1,
      skippedRows: 1,
      proposedHours: 4.27,
    })
  })
})
