import { describe, expect, it } from 'vitest'
import type { CandidateDTO } from '../../../types'
import { sortCandidates } from './sort-candidates'

function row(id: string, overrides: Partial<CandidateDTO> = {}): CandidateDTO {
  return {
    id,
    name: id,
    email: null,
    phone: null,
    city: null,
    institute: null,
    educationLevel: null,
    graduationYear: null,
    currentPosition: null,
    currentCompany: null,
    experienceYears: null,
    noticePeriod: null,
    reasonToSwitch: null,
    currentSalary: null,
    expectedSalary: null,
    expectedSalaryPartTime: null,
    appliedJobOpeningId: null,
    appliedJobOpeningCode: null,
    appliedJobOpeningTitle: null,
    resumeFileName: null,
    resumeUrl: null,
    applicationMessage: null,
    applicationEmailSubject: null,
    applicationEmailReceivedAt: null,
    loomLink: null,
    hrRemarks: null,
    interviewerRemarks: null,
    status: 'NEW_APPLICANTS',
    createdById: 'user-1',
    createdByName: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('sortCandidates', () => {
  it('sorts names without mutating input', () => {
    const input = [row('b', { name: 'Zara' }), row('a', { name: 'Ali' })]

    expect(sortCandidates(input, { by: 'name', order: 'asc' }).map((item) => item.id)).toEqual([
      'a',
      'b',
    ])
    expect(input.map((item) => item.id)).toEqual(['b', 'a'])
  })

  it('sorts dates descending', () => {
    const input = [
      row('older', { createdAt: '2026-01-01T00:00:00.000Z' }),
      row('newer', { createdAt: '2026-02-01T00:00:00.000Z' }),
    ]

    expect(
      sortCandidates(input, { by: 'createdAt', order: 'desc' }).map((item) => item.id),
    ).toEqual(['newer', 'older'])
  })

  it('keeps missing numeric values last', () => {
    const input = [
      row('missing'),
      row('junior', { experienceYears: 2 }),
      row('senior', { experienceYears: 8 }),
    ]

    expect(
      sortCandidates(input, { by: 'experienceYears', order: 'desc' }).map((item) => item.id),
    ).toEqual(['senior', 'junior', 'missing'])
  })
})
