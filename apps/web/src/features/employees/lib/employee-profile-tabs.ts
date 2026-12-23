export const EMPLOYEE_PROFILE_TABS = ['overview', 'attendance', 'leave', 'documents'] as const

type EmployeeProfileTab = (typeof EMPLOYEE_PROFILE_TABS)[number]

export function employeeProfileTab(value: string | null): EmployeeProfileTab {
  return EMPLOYEE_PROFILE_TABS.includes(value as EmployeeProfileTab)
    ? (value as EmployeeProfileTab)
    : 'overview'
}
