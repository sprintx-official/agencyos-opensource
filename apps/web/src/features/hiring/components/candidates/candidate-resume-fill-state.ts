import type { CandidateDTO, CandidateResumeFillDTO } from '../../types'

export interface FormState {
  name: string
  email: string
  phone: string
  city: string
  institute: string
  educationLevel: string
  graduationYear: string
  currentPosition: string
  currentCompany: string
  experienceYears: string
  noticePeriod: string
  reasonToSwitch: string
  currentSalary: string
  expectedSalary: string
  expectedSalaryPartTime: string
  appliedJobOpeningId: string
  loomLink: string
  hrRemarks: string
  interviewerRemarks: string
  status: string
}

export function initialCandidateForm(candidate: CandidateDTO | null): FormState {
  const year = new Date().getFullYear()
  return {
    name: candidate?.name ?? '',
    email: candidate?.email ?? '',
    phone: candidate?.phone ?? '',
    city: candidate?.city ?? '',
    institute: candidate?.institute ?? '',
    educationLevel: candidate?.educationLevel ?? '',
    graduationYear: candidate?.graduationYear?.toString() ?? String(year),
    currentPosition: candidate?.currentPosition ?? '',
    currentCompany: candidate?.currentCompany ?? '',
    experienceYears: candidate?.experienceYears?.toString() ?? '',
    noticePeriod: candidate?.noticePeriod ?? '',
    reasonToSwitch: candidate?.reasonToSwitch ?? '',
    currentSalary: candidate?.currentSalary?.toString() ?? '',
    expectedSalary: candidate?.expectedSalary?.toString() ?? '',
    expectedSalaryPartTime: candidate?.expectedSalaryPartTime?.toString() ?? '',
    appliedJobOpeningId: candidate?.appliedJobOpeningId ?? '',
    loomLink: candidate?.loomLink ?? '',
    hrRemarks: candidate?.hrRemarks ?? '',
    interviewerRemarks: candidate?.interviewerRemarks ?? '',
    status: candidate?.status ?? 'NEW_APPLICANTS',
  }
}

export function resumeFillFields(fill: CandidateResumeFillDTO): Set<keyof FormState> {
  return new Set(
    Object.entries(fill)
      .filter(([, value]) => value !== null && value !== undefined)
      .map(([key]) => key as keyof FormState),
  )
}

export function overlayResumeFill(form: FormState, fill: CandidateResumeFillDTO): FormState {
  const next = { ...form }
  for (const key of resumeFillFields(fill)) {
    const value = fill[key as keyof CandidateResumeFillDTO]
    if (value !== null && value !== undefined) next[key] = String(value)
  }
  return next
}
