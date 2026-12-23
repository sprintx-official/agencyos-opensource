import { describe, expect, it } from 'vitest'
import { formatTaskDuration, taskDurationLabel, taskDurationMs } from './task-duration'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

describe('taskDurationMs', () => {
  it('measures creation to completion for a finished task', () => {
    const task = {
      createdAt: '2026-09-12T00:00:00.000Z',
      completedAt: '2026-09-15T04:00:00.000Z',
    }

    expect(taskDurationMs(task)).toBe(3 * DAY + 4 * HOUR)
  })

  it('measures up to now for an open task, ignoring the clock argument default', () => {
    const task = { createdAt: '2026-09-12T00:00:00.000Z', completedAt: null }

    expect(taskDurationMs(task, new Date('2026-09-13T02:00:00.000Z').getTime())).toBe(
      DAY + 2 * HOUR,
    )
  })

  it('never returns a negative duration for clock skew', () => {
    const task = {
      createdAt: '2026-09-15T00:00:00.000Z',
      completedAt: '2026-09-12T00:00:00.000Z',
    }

    expect(taskDurationMs(task)).toBe(0)
  })
})

describe('formatTaskDuration', () => {
  it('prefers days and hours for long spans', () => {
    expect(formatTaskDuration(3 * DAY + 4 * HOUR + 30 * 60_000)).toBe('3d 4h')
  })

  it('uses hours and minutes within a day', () => {
    expect(formatTaskDuration(5 * HOUR + 12 * 60_000)).toBe('5h 12m')
  })

  it('falls back to minutes under an hour', () => {
    expect(formatTaskDuration(43 * 60_000)).toBe('43m')
    expect(formatTaskDuration(0)).toBe('0m')
  })
})

describe('taskDurationLabel', () => {
  it('labels an open task with elapsed time', () => {
    expect(
      taskDurationLabel(
        { createdAt: '2026-09-12T00:00:00.000Z', completedAt: null },
        new Date('2026-09-12T06:45:00.000Z').getTime(),
      ),
    ).toBe('6h 45m')
  })
})
