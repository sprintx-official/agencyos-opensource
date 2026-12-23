import type { EmployeeEmploymentStatus, EmployeeEmploymentType } from '../types'

export const EMPLOYMENT_TYPE_OPTIONS: { value: EmployeeEmploymentType; label: string }[] = [
  { value: 'PERMANENT', label: 'Permanent' },
  { value: 'PROBATION', label: 'Probation' },
  { value: 'INTERN', label: 'Intern' },
]

export const EMPLOYMENT_STATUS_OPTIONS: { value: EmployeeEmploymentStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_LEAVE', label: 'On leave' },
  { value: 'RESIGNED', label: 'Resigned' },
  { value: 'TERMINATED', label: 'Terminated' },
]
