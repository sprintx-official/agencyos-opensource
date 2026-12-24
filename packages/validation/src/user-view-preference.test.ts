import { describe, expect, it } from 'vitest'
import { viewKeySchema } from './user-view-preference'

describe('viewKeySchema', () => {
  it('accepts a registered preference key', () => {
    expect(viewKeySchema.parse('tasks.list')).toBe('tasks.list')
  })

  it('rejects an unregistered preference key', () => {
    expect(viewKeySchema.safeParse('task.list').success).toBe(false)
  })
})
