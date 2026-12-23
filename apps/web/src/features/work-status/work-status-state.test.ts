import { describe, expect, it } from 'vitest'
import type { WorkDayStatusDTO, WorkStatusReviewRow } from '@agencyos/types'
import {
  buildWorkStatusSummary,
  remainingBenchHoursForStatus,
  workStatusExceptions,
} from './work-status-state'

function status(overrides: Partial<WorkDayStatusDTO> = {}): WorkDayStatusDTO {
  return {
    id: 'status-1',
    userId: 'user-1',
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

function row(index: number, overrides: Partial<WorkDayStatusDTO> = {}): WorkStatusReviewRow {
  return {
    user: {
      id: `user-${index}`,
      firstName: `Builder ${index}`,
      lastName: 'Test',
      avatarUrl: null,
      role: 'BUILDER',
      status: 'ACTIVE',
    },
    status: status({ id: `status-${index}`, userId: `user-${index}`, ...overrides }),
  }
}

describe('buildWorkStatusSummary', () => {
  it('shows exact hour-and-minute durations and uses the status date for a bench request', () => {
    expect(buildWorkStatusSummary(status())).toEqual({
      date: '2026-07-27',
      tracked: '3h 44m',
      bench: '0h',
      leave: '0h',
      missing: '4h 16m',
      expected: '8h',
      pending: '0h',
      pendingHours: 0,
      remainingHours: 4.27,
    })
  })
})

describe('remainingBenchHoursForStatus', () => {
  it('subtracts every pending request from the missing allocation', () => {
    const current = status({
      benchRequests: [
        {
          id: 'request-1',
          userId: 'user-1',
          date: '2026-07-27',
          hours: 2,
          reason: 'BLOCKED',
          note: null,
          status: 'PENDING',
          reviewedAt: null,
          reviewNote: null,
        },
        {
          id: 'request-2',
          userId: 'user-1',
          date: '2026-07-27',
          hours: 1,
          reason: 'OTHER',
          note: null,
          status: 'APPROVED',
          reviewedAt: null,
          reviewNote: null,
        },
      ],
    })

    expect(remainingBenchHoursForStatus(current)).toBe(2.27)
  })

  it('never returns a negative requestable duration', () => {
    const current = status({
      missingHours: 1,
      benchRequests: [
        {
          id: 'request-1',
          userId: 'user-1',
          date: '2026-07-27',
          hours: 2,
          reason: 'BLOCKED',
          note: null,
          status: 'PENDING',
          reviewedAt: null,
          reviewNote: null,
        },
      ],
    })

    expect(remainingBenchHoursForStatus(current)).toBe(0)
  })
})

describe('workStatusExceptions', () => {
  it('keeps all exception rows instead of hiding builders after the sixth row', () => {
    const rows = Array.from({ length: 7 }, (_, index) => row(index + 1))

    expect(workStatusExceptions(rows)).toHaveLength(7)
  })

  it('removes complete rows that do not need review', () => {
    const complete = row(2, {
      missingHours: 0,
      status: 'COMPLETE',
      reviewStatus: 'APPROVED',
    })

    expect(workStatusExceptions([row(1), complete]).map((item) => item.user.id)).toEqual(['user-1'])
  })
})
