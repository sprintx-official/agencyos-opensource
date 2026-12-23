import { EDUCATION_DEGREE_OPTIONS, normalizeEducationDegree } from '@agencyos/types'
import { CANDIDATE_KANBAN_COLUMNS } from '@/shared/lib/constants'
import type { CandidateDTO } from '../../../types'

export const SERIF = { fontFamily: "'Instrument Serif', Georgia, serif" }

const EDUCATION_LABEL: Record<string, string> = Object.fromEntries([
  ...EDUCATION_DEGREE_OPTIONS.map(({ value, label }) => [value, label]),
  ['BACHELOR', "Bachelor's (Unspecified)"],
  ['MASTER', "Master's (Unspecified)"],
  ['PHD', 'PhD (Unspecified)'],
  ['OTHER', 'Other / Not Listed'],
])

export function educationDegreeLabel(value: string): string {
  return EDUCATION_LABEL[value] ?? normalizeEducationDegree(value)
}

export function statusLabel(status: CandidateDTO['status']) {
  return CANDIDATE_KANBAN_COLUMNS.find((c) => c.id === status)?.label ?? status
}
