import { describe, expect, it } from 'vitest'
import { importCareersEmailCandidateSchema } from '@agencyos/validation'
import { scoreResponses } from '../hiring.dto'

describe('careers email import validation', () => {
  it('accepts opaque Microsoft IDs and trims the candidate name', () => {
    expect(
      importCareersEmailCandidateSchema.parse({
        messageId: 'AAMk-message',
        attachmentId: 'AAMk-attachment',
        name: '  Ada Applicant  ',
      }),
    ).toEqual({
      messageId: 'AAMk-message',
      attachmentId: 'AAMk-attachment',
      name: 'Ada Applicant',
    })
  })

  it('rejects blank IDs and browser-supplied sender metadata', () => {
    expect(() =>
      importCareersEmailCandidateSchema.parse({
        messageId: '',
        attachmentId: 'AAMk-attachment',
        name: 'Ada Applicant',
        trustedEmail: 'fake@example.com',
      }),
    ).toThrow()
  })
})

describe('scoreResponses', () => {
  it('scores 3 correct + 1 partial + 2 wrong as 3.5 points / 58%', () => {
    const s = scoreResponses([
      { rating: 'CORRECT' },
      { rating: 'CORRECT' },
      { rating: 'CORRECT' },
      { rating: 'PARTIAL_CORRECT' },
      { rating: 'WRONG' },
      { rating: 'WRONG' },
    ])
    expect(s.totalQuestions).toBe(6)
    expect(s.correctCount).toBe(3)
    expect(s.partialCount).toBe(1)
    expect(s.wrongCount).toBe(2)
    expect(s.totalPoints).toBe(3.5)
    expect(s.scorePercentage).toBe(58)
  })

  it('all wrong → 0%', () => {
    const s = scoreResponses([{ rating: 'WRONG' }, { rating: 'WRONG' }])
    expect(s.totalPoints).toBe(0)
    expect(s.scorePercentage).toBe(0)
  })

  it('empty → 0% (no divide by zero)', () => {
    const s = scoreResponses([])
    expect(s.totalQuestions).toBe(0)
    expect(s.scorePercentage).toBe(0)
  })
})
