import { describe, expect, it } from 'vitest'
import { bulkBenchConfirmSchema, bulkBenchPreviewSchema } from './work-status'

const teamId = '11111111-1111-4111-8111-111111111111'
const userId = '22222222-2222-4222-8222-222222222222'
const requestId = '33333333-3333-4333-8333-333333333333'

describe('bulk bench preview validation', () => {
  it('rejects calendar dates that do not exist', () => {
    expect(
      bulkBenchPreviewSchema.safeParse({
        action: 'DECLARE_SELF',
        period: 'MONTH',
        anchorDate: '2026-02-31',
        scope: 'SELF',
        reason: 'OTHER',
      }).success,
    ).toBe(false)
  })

  it('requires a reason for self declarations', () => {
    expect(
      bulkBenchPreviewSchema.safeParse({
        action: 'DECLARE_SELF',
        period: 'WEEK',
        anchorDate: '2026-07-27',
        scope: 'SELF',
      }).success,
    ).toBe(false)
  })

  it('accepts a self declaration without a team or member', () => {
    expect(
      bulkBenchPreviewSchema.safeParse({
        action: 'DECLARE_SELF',
        period: 'MONTH',
        anchorDate: '2026-07-01',
        scope: 'SELF',
        reason: 'NO_ASSIGNED_WORK',
        note: '',
      }).success,
    ).toBe(true)
  })

  it('requires the matching identifiers for member and team actions', () => {
    expect(
      bulkBenchPreviewSchema.safeParse({
        action: 'ADD',
        period: 'WEEK',
        anchorDate: '2026-07-27',
        scope: 'MEMBER',
        teamId,
        reason: 'BLOCKED',
      }).success,
    ).toBe(false)
    expect(
      bulkBenchPreviewSchema.safeParse({
        action: 'APPROVE',
        period: 'WEEK',
        anchorDate: '2026-07-27',
        scope: 'TEAM',
        teamId,
        userId,
      }).success,
    ).toBe(false)
  })
})

describe('bulk bench confirmation validation', () => {
  it('accepts add rows and rejects request rows for an add operation', () => {
    const input = {
      action: 'ADD',
      period: 'WEEK',
      anchorDate: '2026-07-27',
      scope: 'MEMBER',
      teamId,
      userId,
      reason: 'TRAINING',
    }

    expect(
      bulkBenchConfirmSchema.safeParse({
        ...input,
        rows: [{ userId, date: '2026-07-27', hours: 4.27 }],
      }).success,
    ).toBe(true)
    expect(
      bulkBenchConfirmSchema.safeParse({
        ...input,
        rows: [{ requestId }],
      }).success,
    ).toBe(false)
  })

  it('accepts request rows and rejects editable hours for approval', () => {
    const input = {
      action: 'APPROVE',
      period: 'MONTH',
      anchorDate: '2026-07-01',
      scope: 'TEAM',
      teamId,
    }

    expect(
      bulkBenchConfirmSchema.safeParse({
        ...input,
        rows: [{ requestId }],
      }).success,
    ).toBe(true)
    expect(
      bulkBenchConfirmSchema.safeParse({
        ...input,
        rows: [{ userId, date: '2026-07-01', hours: 1 }],
      }).success,
    ).toBe(false)
  })

  it('rejects duplicate daily and request rows', () => {
    expect(
      bulkBenchConfirmSchema.safeParse({
        action: 'DECLARE_SELF',
        period: 'WEEK',
        anchorDate: '2026-07-27',
        scope: 'SELF',
        reason: 'OTHER',
        rows: [
          { userId, date: '2026-07-27', hours: 1 },
          { userId, date: '2026-07-27', hours: 2 },
        ],
      }).success,
    ).toBe(false)
    expect(
      bulkBenchConfirmSchema.safeParse({
        action: 'APPROVE',
        period: 'WEEK',
        anchorDate: '2026-07-27',
        scope: 'TEAM',
        teamId,
        rows: [{ requestId }, { requestId }],
      }).success,
    ).toBe(false)
  })
})
