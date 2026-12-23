import { describe, expect, it } from 'vitest'
import {
  getTaskSortOptions,
  normalizeTaskSortForView,
  sortTasks,
  TASK_DEFAULT_SORT,
} from './sort-tasks'

describe('task sorting', () => {
  it('defaults to relevance and offers it in list and kanban views', () => {
    expect(TASK_DEFAULT_SORT).toEqual({ by: 'relevance', order: 'asc' })
    for (const view of ['list', 'kanban'] as const) {
      expect(getTaskSortOptions(view)[0]).toEqual({ value: 'relevance', label: 'Relevance' })
    }
  })
  it('hides status sorting in kanban', () => {
    expect(getTaskSortOptions('kanban').some((option) => option.value === 'status')).toBe(false)
    expect(getTaskSortOptions('list').some((option) => option.value === 'status')).toBe(true)
  })

  it('falls back to the default sort when kanban receives status sorting', () => {
    expect(normalizeTaskSortForView({ by: 'status', order: 'desc' }, 'kanban')).toEqual(
      TASK_DEFAULT_SORT,
    )
  })

  it('includes last updated as a shared sort option', () => {
    expect(getTaskSortOptions('list').some((option) => option.value === 'updatedAt')).toBe(true)
    expect(getTaskSortOptions('kanban').some((option) => option.value === 'updatedAt')).toBe(true)
  })

  it('sorts by due date while keeping empty due dates at the end', () => {
    const tasks = [
      { id: '3', dueDate: null, title: 'No due', status: 'TODO', priority: 'MEDIUM' },
      {
        id: '2',
        dueDate: '2026-07-10T00:00:00.000Z',
        title: 'Later',
        status: 'TODO',
        priority: 'MEDIUM',
      },
      {
        id: '1',
        dueDate: '2026-07-08T00:00:00.000Z',
        title: 'Sooner',
        status: 'TODO',
        priority: 'MEDIUM',
      },
    ]

    expect(sortTasks(tasks as never[], 'dueDate', 'asc').map((task) => task.id)).toEqual([
      '1',
      '2',
      '3',
    ])
  })

  it('sorts by last updated descending', () => {
    const tasks = [
      {
        id: '1',
        updatedAt: '2026-07-08T00:00:00.000Z',
        title: 'Older',
        status: 'TODO',
        priority: 'MEDIUM',
      },
      {
        id: '2',
        updatedAt: '2026-07-10T00:00:00.000Z',
        title: 'Newer',
        status: 'TODO',
        priority: 'MEDIUM',
      },
    ]

    expect(sortTasks(tasks as never[], 'updatedAt', 'desc').map((task) => task.id)).toEqual([
      '2',
      '1',
    ])
  })
})
