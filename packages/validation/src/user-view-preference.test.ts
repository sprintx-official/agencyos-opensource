import { describe, expect, it } from 'vitest'
import { viewKeySchema } from './user-view-preference'

describe('viewKeySchema', () => {
  it('accepts the Hiring candidate list preference key', () => {
    expect(viewKeySchema.parse('hiring.candidates.list')).toBe('hiring.candidates.list')
  })

  it('rejects an unregistered Hiring preference key', () => {
    expect(viewKeySchema.safeParse('hiring.candidate.list').success).toBe(false)
  })
})
