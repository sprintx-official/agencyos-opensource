import type { EmployeeRecord } from '../types'

export type EmployeeScope = 'current' | 'former' | 'all'

const isCurrentEmployee = (employee: EmployeeRecord) =>
  employee.employmentStatus === 'ACTIVE' || employee.employmentStatus === 'ON_LEAVE'

const inScope = (employee: EmployeeRecord, scope: EmployeeScope) =>
  scope === 'all' || (scope === 'current') === isCurrentEmployee(employee)

const fullName = (employee: EmployeeRecord) =>
  `${employee.user.firstName} ${employee.user.lastName}`

const matches = (employee: EmployeeRecord, term: string) =>
  `${fullName(employee)} ${employee.employeeCode} ${employee.department ?? ''} ${
    employee.user.designation ?? ''
  }`
    .toLowerCase()
    .includes(term)

export function employeeList(
  all: EmployeeRecord[],
  { scope, search }: { scope: EmployeeScope; search: string },
) {
  const term = search.trim().toLowerCase()
  const scoped = all
    .filter((employee) => inScope(employee, scope))
    .sort((a, b) => fullName(a).localeCompare(fullName(b)))
  return {
    visible: term ? scoped.filter((employee) => matches(employee, term)) : scoped,
    scopedCount: scoped.length,
    counts: {
      current: all.filter(isCurrentEmployee).length,
      former: all.filter((employee) => !isCurrentEmployee(employee)).length,
      all: all.length,
    } satisfies Record<EmployeeScope, number>,
  }
}
