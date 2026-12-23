import { describe, expect, it } from 'vitest'
import { formatKanbanDate, parseTimeEstimate, toDateInputValue } from './kanban-card-fields'

describe('kanban card fields', () => {
  it('formats card dates and estimates', () => {
    expect(formatKanbanDate('2026-09-22T00:00:00.000Z')).toBe('Sep 22')
    expect(formatKanbanDate(null)).toBe('No date')
    expect(toDateInputValue('2026-09-22T00:00:00.000Z')).toBe('2026-09-22')
    expect(parseTimeEstimate('2.5')).toBe(2.5)
    expect(parseTimeEstimate('')).toBeNull()
    expect(parseTimeEstimate('-1')).toBeNull()
  })
})
