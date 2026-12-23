import { describe, expect, it } from 'vitest'
import { overlayResumeFill, resumeFillFields } from './candidate-resume-fill-state'

const form = {
  name: 'Existing',
  email: 'old@example.com',
  phone: '',
  city: 'Lahore',
  institute: '',
  educationLevel: '',
  graduationYear: '2026',
  currentPosition: '',
  currentCompany: '',
  experienceYears: '',
  noticePeriod: '',
  reasonToSwitch: '',
  currentSalary: '',
  expectedSalary: '',
  expectedSalaryPartTime: '',
  appliedJobOpeningId: '',
  loomLink: '',
  hrRemarks: '',
  interviewerRemarks: '',
  status: 'NEW_APPLICANTS',
}

describe('candidate resume form overlay', () => {
  it('overlays returned values while preserving null and absent fields', () => {
    expect(
      overlayResumeFill(form, {
        email: 'cv@example.com',
        city: null,
        graduationYear: 2020,
        experienceYears: 5,
      }),
    ).toMatchObject({
      email: 'cv@example.com',
      city: 'Lahore',
      graduationYear: '2020',
      experienceYears: '5',
    })
  })

  it('highlights only non-null values returned by the fill action', () => {
    expect(resumeFillFields({ email: 'cv@example.com', city: null })).toEqual(new Set(['email']))
  })
})
