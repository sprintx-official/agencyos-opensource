import { Prisma } from '@prisma/client'
import { describe, expect, it } from 'vitest'
import { isUniqueViolation } from '../prisma-errors'

describe('isUniqueViolation', () => {
  it('recognises only P2002', () => {
    const code = (value: string) =>
      new Prisma.PrismaClientKnownRequestError('x', { code: value, clientVersion: 'test' })
    expect(isUniqueViolation(code('P2002'))).toBe(true)
    expect(isUniqueViolation(code('P2025'))).toBe(false)
    expect(isUniqueViolation(new Error('boom'))).toBe(false)
    expect(isUniqueViolation(null)).toBe(false)
  })
})
