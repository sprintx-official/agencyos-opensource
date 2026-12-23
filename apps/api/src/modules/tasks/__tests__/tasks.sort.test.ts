import { describe, expect, it } from 'vitest'
import { buildKanbanTaskOrderBy, buildTaskOrderBy, normalizeTaskSort } from '../tasks.sort'

describe('task sort helpers', () => {
  it('defaults to relevance with nulls-last deadlines for open groups', () => {
    expect(normalizeTaskSort(undefined, undefined)).toEqual({
      sortBy: 'relevance',
      sortOrder: 'asc',
    })
    expect(buildTaskOrderBy(undefined, undefined)).toEqual([
      { dueDate: { sort: 'asc', nulls: 'last' } },
      { createdAt: 'desc' },
      { id: 'asc' },
    ])
  })

  it('keeps relevance deadlines ascending and done work newest first', () => {
    expect(buildKanbanTaskOrderBy('TODO', 'relevance', 'desc')[0]).toEqual({
      dueDate: { sort: 'asc', nulls: 'last' },
    })
    expect(buildKanbanTaskOrderBy('DONE', 'relevance', 'asc')).toEqual([
      { completedAt: { sort: 'desc', nulls: 'last' } },
      { createdAt: 'desc' },
      { id: 'asc' },
    ])
  })

  it('supports last updated descending', () => {
    expect(buildTaskOrderBy('updatedAt', 'desc')).toEqual([
      { updatedAt: 'desc' },
      { createdAt: 'desc' },
      { id: 'asc' },
    ])
  })

  it('reverses priority sort to preserve UI ordering', () => {
    expect(buildTaskOrderBy('priority', 'asc')).toEqual([
      { priority: 'desc' },
      { createdAt: 'desc' },
      { id: 'asc' },
    ])
  })
})
