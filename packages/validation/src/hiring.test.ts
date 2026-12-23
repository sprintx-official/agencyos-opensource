import { describe, expect, it } from 'vitest'
import {
  candidateResumeFillRequestSchema,
  candidateResumeFillSchema,
  hiringResumeFillJobParamSchema,
} from './hiring'

const validFill = {
  name: null,
  email: 'candidate@example.com',
  phone: null,
  city: null,
  institute: null,
  educationLevel: null,
  graduationYear: null,
  currentPosition: null,
  currentCompany: null,
  experienceYears: null,
}

describe('candidateResumeFillSchema', () => {
  it('accepts a complete nullable candidate-field extraction', () => {
    expect(candidateResumeFillSchema.safeParse(validFill).success).toBe(true)
  })

  it('rejects fields outside the candidate fill contract', () => {
    expect(candidateResumeFillSchema.safeParse({ ...validFill, score: 90 }).success).toBe(false)
  })

  it('enforces candidate field bounds', () => {
    expect(candidateResumeFillSchema.safeParse({ ...validFill, experienceYears: 81 }).success).toBe(
      false,
    )
  })
})

describe('hiringResumeFillJobParamSchema', () => {
  it('accepts candidate and job UUIDs', () => {
    expect(
      hiringResumeFillJobParamSchema.safeParse({
        id: '11111111-1111-4111-8111-111111111111',
        jobId: '22222222-2222-4222-8222-222222222222',
      }).success,
    ).toBe(true)
  })

  it('rejects invalid IDs and extra keys', () => {
    expect(
      hiringResumeFillJobParamSchema.safeParse({
        id: 'candidate-1',
        jobId: 'job-1',
        extra: true,
      }).success,
    ).toBe(false)
  })
})

describe('candidateResumeFillRequestSchema', () => {
  it('requires only an idempotency UUID', () => {
    expect(
      candidateResumeFillRequestSchema.safeParse({
        requestId: '33333333-3333-4333-8333-333333333333',
      }).success,
    ).toBe(true)
    expect(candidateResumeFillRequestSchema.safeParse({ requestId: 'retry-me' }).success).toBe(
      false,
    )
  })
})
