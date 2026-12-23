import { describe, expect, it } from 'vitest'
import { createDeliverableSchema } from './deliverable'

const validCreateDeliverable = {
  name: 'Landing page build',
  status: 'PENDING',
  billingType: 'FIXED',
  orderType: 'NEW',
  internalDeadline: '2026-07-15',
}

describe('deliverable validation', () => {
  it('requires core create fields', () => {
    const result = createDeliverableSchema.safeParse({})

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path[0])).toEqual([
        'name',
        'status',
        'billingType',
        'orderType',
        'internalDeadline',
      ])
    }
  })

  it('accepts a complete create payload', () => {
    expect(createDeliverableSchema.safeParse(validCreateDeliverable).success).toBe(true)
  })

  it('accepts client rating or explicit no-rating state', () => {
    expect(
      createDeliverableSchema.safeParse({
        ...validCreateDeliverable,
        clientRating: 5,
      }).success,
    ).toBe(true)
    expect(
      createDeliverableSchema.safeParse({
        ...validCreateDeliverable,
        clientRating: null,
        clientRatingUnavailable: true,
      }).success,
    ).toBe(true)
  })

  it('rejects a rating outside 1-5 and a rating with no-rating state', () => {
    expect(
      createDeliverableSchema.safeParse({
        ...validCreateDeliverable,
        clientRating: 6,
      }).success,
    ).toBe(false)
    expect(
      createDeliverableSchema.safeParse({
        ...validCreateDeliverable,
        clientRating: 5,
        clientRatingUnavailable: true,
      }).success,
    ).toBe(false)
  })
})
