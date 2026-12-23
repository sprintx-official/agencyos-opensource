import { describe, expect, it } from 'vitest'
import { changeOpportunityStatusSchema } from './opportunity'

describe('opportunity validation', () => {
  it('requires a reason when skipping an opportunity', () => {
    const result = changeOpportunityStatusSchema.safeParse({ status: 'SKIPPED' })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['lostReason'])
    }
  })
})
