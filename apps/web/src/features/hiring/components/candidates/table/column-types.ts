import type { CandidateBody } from '../../../api'

export type CandidateSortField = 'name' | 'experienceYears' | 'createdAt'

export interface CandidateSort {
  by: CandidateSortField
  order: 'asc' | 'desc'
}

export type CandidateFieldUpdate = (id: string, body: Partial<CandidateBody>) => Promise<void>

export const CANDIDATE_COLUMN_DEFAULT_ORDER: string[] = [
  'name',
  'status',
  'jobOpening',
  'experienceYears',
  'currentPosition',
  'currentCompany',
  'city',
  'noticePeriod',
  'email',
  'phone',
  'institute',
  'educationLevel',
  'graduationYear',
  'currentSalary',
  'expectedSalary',
  'expectedSalaryPartTime',
  'reasonToSwitch',
  'hrRemarks',
  'interviewerRemarks',
  'loom',
  'resume',
  'applicationEmailSubject',
  'applicationEmailReceivedAt',
  'applicationMessage',
  'createdBy',
  'createdAt',
  'updatedAt',
  'actions',
]
