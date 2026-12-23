import { describe, expect, it } from 'vitest'

import { computeStatusDurations } from '../task-status-durations'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const createdAt = new Date('2026-09-12T00:00:00.000Z')

describe('computeStatusDurations', () => {
  it('attributes the whole span to the current status when nothing moved', () => {
    const durations = computeStatusDurations({
      createdAt,
      completedAt: null,
      currentStatus: 'TODO',
      transitions: [],
      now: createdAt.getTime() + 2 * DAY,
    })

    expect(durations).toEqual([{ status: 'TODO', ms: 2 * DAY }])
  })

  it('splits the span across recorded transitions', () => {
    const durations = computeStatusDurations({
      createdAt,
      completedAt: null,
      currentStatus: 'IN_REVIEW',
      transitions: [
        { at: new Date('2026-09-13T00:00:00.000Z'), from: 'TODO', to: 'IN_PROGRESS' },
        { at: new Date('2026-09-14T06:00:00.000Z'), from: 'IN_PROGRESS', to: 'IN_REVIEW' },
      ],
      now: createdAt.getTime() + 3 * DAY,
    })

    expect(durations).toEqual([
      { status: 'IN_PROGRESS', ms: DAY + 6 * HOUR },
      { status: 'TODO', ms: DAY },
      { status: 'IN_REVIEW', ms: 18 * HOUR },
    ])
  })

  it('ends the final status at completion, so DONE accrues no time', () => {
    // Moving to DONE is what completes the task, so the transition and completedAt coincide.
    const completedAt = new Date('2026-09-13T12:00:00.000Z')
    const durations = computeStatusDurations({
      createdAt,
      completedAt,
      currentStatus: 'DONE',
      transitions: [
        { at: new Date('2026-09-13T00:00:00.000Z'), from: 'TODO', to: 'IN_PROGRESS' },
        { at: completedAt, from: 'IN_PROGRESS', to: 'DONE' },
      ],
      now: createdAt.getTime() + 30 * DAY,
    })

    expect(durations.map((entry) => entry.status)).toEqual(['TODO', 'IN_PROGRESS'])
    expect(durations).toEqual([
      { status: 'TODO', ms: DAY },
      { status: 'IN_PROGRESS', ms: 12 * HOUR },
    ])
  })

  it('ignores transitions recorded without from/to rather than guessing from prose', () => {
    const durations = computeStatusDurations({
      createdAt,
      completedAt: null,
      currentStatus: 'IN_PROGRESS',
      transitions: [{ at: new Date('2026-09-13T00:00:00.000Z'), from: null, to: null }],
      now: createdAt.getTime() + 2 * DAY,
    })

    expect(durations).toEqual([{ status: 'IN_PROGRESS', ms: 2 * DAY }])
  })

  it('sorts the longest status first', () => {
    const durations = computeStatusDurations({
      createdAt,
      completedAt: null,
      currentStatus: 'IN_REVIEW',
      transitions: [
        { at: new Date('2026-09-14T00:00:00.000Z'), from: 'TODO', to: 'IN_PROGRESS' },
        { at: new Date('2026-09-14T01:00:00.000Z'), from: 'IN_PROGRESS', to: 'IN_REVIEW' },
      ],
      now: createdAt.getTime() + 3 * DAY,
    })

    expect(durations[0].status).toBe('TODO')
  })
})
