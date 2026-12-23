import { describe, expect, it } from 'vitest'
import type { DeliverableInfo } from '@agencyos/types'
import {
  HOUR_MS,
  countdownLabel,
  fitCount,
  selectDeadlineChips,
  urgencyClass,
} from './project-deadline-chips.logic'

function deliverable(over: {
  id?: string
  name?: string
  status?: string
  internalDeadline?: string | null
}): DeliverableInfo {
  return {
    id: over.id ?? 'd1',
    name: over.name ?? 'Deliverable',
    status: over.status ?? 'IN_PROGRESS',
    internalDeadline: over.internalDeadline ?? null,
  } as unknown as DeliverableInfo
}

const iso = (offsetMs: number) =>
  new Date(Date.parse('2026-06-15T12:00:00Z') + offsetMs).toISOString()

describe('selectDeadlineChips', () => {
  it('keeps only in-progress deliverables', () => {
    const chips = selectDeadlineChips([
      deliverable({ id: 'a', status: 'PENDING', internalDeadline: iso(HOUR_MS) }),
      deliverable({ id: 'b', status: 'IN_PROGRESS', internalDeadline: iso(HOUR_MS) }),
      deliverable({ id: 'c', status: 'COMPLETED', internalDeadline: iso(HOUR_MS) }),
      deliverable({ id: 'd', status: 'IN_REVIEW', internalDeadline: iso(HOUR_MS) }),
    ])

    expect(chips.map((c) => c.id)).toEqual(['b'])
  })

  it('drops in-progress deliverables with no internal deadline', () => {
    const chips = selectDeadlineChips([
      deliverable({ id: 'a', internalDeadline: null }),
      deliverable({ id: 'b', internalDeadline: iso(HOUR_MS) }),
    ])

    expect(chips.map((c) => c.id)).toEqual(['b'])
  })

  it('sorts soonest first regardless of input order', () => {
    const chips = selectDeadlineChips([
      deliverable({ id: 'late', internalDeadline: iso(72 * HOUR_MS) }),
      deliverable({ id: 'soon', internalDeadline: iso(2 * HOUR_MS) }),
      deliverable({ id: 'middle', internalDeadline: iso(30 * HOUR_MS) }),
    ])

    expect(chips.map((c) => c.id)).toEqual(['soon', 'middle', 'late'])
  })

  it('keeps overdue deliverables rather than hiding them', () => {
    const chips = selectDeadlineChips([
      deliverable({ id: 'overdue', internalDeadline: iso(-HOUR_MS) }),
    ])

    expect(chips.map((c) => c.id)).toEqual(['overdue'])
  })

  it('returns nothing when no deliverable qualifies', () => {
    expect(selectDeadlineChips([])).toEqual([])
    expect(
      selectDeadlineChips([deliverable({ status: 'COMPLETED', internalDeadline: iso(HOUR_MS) })]),
    ).toEqual([])
  })

  it('exposes the deadline as an absolute timestamp', () => {
    const deadline = iso(HOUR_MS)
    expect(selectDeadlineChips([deliverable({ internalDeadline: deadline })])[0].deadlineMs).toBe(
      Date.parse(deadline),
    )
  })
})

describe('countdownLabel', () => {
  it('labels a past deadline as overdue', () => {
    expect(countdownLabel(-9 * HOUR_MS - 48 * 60_000)).toBe('9h 48m overdue')
  })

  it('does not round a sub-minute remainder up', () => {
    expect(countdownLabel(-1_000)).toBe('< 1m overdue')
  })

  it('uses hours and minutes under a day', () => {
    expect(countdownLabel(9 * HOUR_MS + 48 * 60_000)).toBe('9h 48m')
  })

  it('uses days and hours above a day', () => {
    expect(countdownLabel(19 * 86_400_000 + 23 * HOUR_MS)).toBe('19d 23h')
  })

  it('reports a whole day without a trailing zero unit', () => {
    expect(countdownLabel(86_400_000)).toBe('1d')
    expect(countdownLabel(HOUR_MS)).toBe('1h')
  })

  it('treats the exact deadline as due now, not overdue', () => {
    expect(countdownLabel(0)).toBe('< 1m')
  })
})

describe('urgencyClass', () => {
  it('is red when overdue', () => {
    expect(urgencyClass(-1)).toBe('text-red-600 font-medium')
  })

  it('is red inside 24 hours', () => {
    expect(urgencyClass(23 * HOUR_MS)).toBe('text-red-600 font-medium')
  })

  it('switches to amber at exactly 24 hours', () => {
    expect(urgencyClass(24 * HOUR_MS)).toBe('text-amber-600 font-medium')
  })

  it('stays amber inside 48 hours', () => {
    expect(urgencyClass(47 * HOUR_MS)).toBe('text-amber-600 font-medium')
  })

  it('is muted at exactly 48 hours', () => {
    expect(urgencyClass(48 * HOUR_MS)).toBe('text-muted')
  })

  it('is muted far out', () => {
    expect(urgencyClass(30 * 86_400_000)).toBe('text-muted')
  })
})

describe('fitCount', () => {
  it('returns zero when there are no chips', () => {
    expect(fitCount([], 500, 20)).toBe(0)
  })

  it('shows every chip when they all fit', () => {
    expect(fitCount([100, 100], 300, 20)).toBe(2)
  })

  it('reserves room for the badge while chips remain', () => {
    // 100 + badge(20) + gap(6) = 126, so 125 must collapse and 126 must not.
    expect(fitCount([100, 100], 125, 20)).toBe(0)
    expect(fitCount([100, 100], 126, 20)).toBe(1)
  })

  it('does not reserve badge room for the final chip', () => {
    // The last chip fits exactly; a wrongly reserved badge would give 0.
    expect(fitCount([100], 100, 20)).toBe(1)
  })

  it('counts the gap between chips', () => {
    expect(fitCount([10, 10], 26, 0, 6)).toBe(2)
    expect(fitCount([10, 10], 25, 0, 6)).toBe(1)
  })

  it('returns zero when there is no space at all', () => {
    expect(fitCount([100], 0, 20)).toBe(0)
  })

  it('never returns more than the number of chips', () => {
    expect(fitCount([10, 10, 10], 10_000, 20)).toBe(3)
  })

  it('stops at the first chip that does not fit', () => {
    // The wide second chip blocks the third even though the third is narrow.
    expect(fitCount([10, 500, 10], 120, 0, 6)).toBe(1)
  })
})
