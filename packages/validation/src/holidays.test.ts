import { describe, expect, it } from 'vitest'
import { createHolidaySchema, updateHolidaySchema } from './holiday'
const base = { name: 'Company tour', date: '2026-11-02' }
const userId = '11111111-1111-4111-8111-111111111111'
describe('company holidays', () => {
  it('keeps old holidays as full days for everyone', () => {
    expect(createHolidaySchema.parse(base)).toMatchObject({ days: 1, userIds: [] })
  })
  it('accepts half days for selected employees', () => {
    expect(createHolidaySchema.parse({ ...base, days: 0.5, userIds: [userId] })).toMatchObject({
      days: 0.5,
      userIds: [userId],
    })
  })
  it.each([0, -1, 0.25, 1.5, 2])('rejects unsupported holiday allowance %s', (days) => {
    expect(createHolidaySchema.safeParse({ ...base, days }).success).toBe(false)
  })
  it('rejects invalid dates and duplicate recipients', () => {
    expect(createHolidaySchema.safeParse({ ...base, date: '2026-02-30' }).success).toBe(false)
    expect(createHolidaySchema.safeParse({ ...base, userIds: [userId, userId] }).success).toBe(
      false,
    )
  })
  it('does not reset recipient or duration fields omitted from old edit clients', () => {
    expect(updateHolidaySchema.parse(base)).not.toHaveProperty('days')
    expect(updateHolidaySchema.parse(base)).not.toHaveProperty('userIds')
  })
})
