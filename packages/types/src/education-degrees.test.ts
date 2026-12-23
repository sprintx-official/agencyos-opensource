import { describe, expect, it } from 'vitest'
import { EDUCATION_LEVELS } from './hiring'

describe('candidate education degrees', () => {
  it('orders detailed software degrees before business and engineering degrees', () => {
    expect(EDUCATION_LEVELS.slice(0, 3)).toEqual([
      'Associate Degree in Computing',
      'BS Computer Science',
      'BS Software Engineering',
    ])
    expect(EDUCATION_LEVELS).toContain('BS Information Technology')
    expect(EDUCATION_LEVELS).toContain('MS Software Engineering')

    const businessIndex = EDUCATION_LEVELS.indexOf('BBA' as never)
    const engineeringIndex = EDUCATION_LEVELS.indexOf('BS Mechanical Engineering' as never)
    expect(businessIndex).toBeGreaterThan(0)
    expect(engineeringIndex).toBeGreaterThan(businessIndex)
  })

  it('does not contain duplicate stored degree values', () => {
    expect(new Set(EDUCATION_LEVELS).size).toBe(EDUCATION_LEVELS.length)
  })
})
