import { describe, expect, it } from 'vitest'
import { educationLevelSchema } from './hiring'

describe('educationLevelSchema', () => {
  it('accepts a catalog degree with its discipline', () => {
    expect(educationLevelSchema.safeParse('BS Computer Science').success).toBe(true)
  })

  it('rejects arbitrary education text outside the catalog', () => {
    expect(educationLevelSchema.safeParse('My Custom Degree').success).toBe(false)
  })
})
