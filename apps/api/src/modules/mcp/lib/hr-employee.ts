import { listEmployeeRecords } from '../../employees/employees.service'
import { personName } from './hr-dates'

interface EmployeeRecordView {
  userId: string
  employeeCode: string
  joiningDate: Date | null
  department: string | null
  employmentType: string
  employmentStatus: string
  user: {
    firstName: string
    lastName: string
    email: string | null
    designation: string | null
    role: string
    status: string
    shift: { name: string } | null
  }
  reportsTo: { userId: string; user: { firstName: string; lastName: string } } | null
}

export interface EmployeeSummary {
  userId: string
  name: string
  email: string | null
  designation: string | null
  role: string
  accountStatus: string
  employeeCode: string
  department: string | null
  employmentType: string
  employmentStatus: string
  joiningDate: string | null
  reportsTo: { userId: string; name: string } | null
  shift: string | null
}

function toEmployeeSummary(record: EmployeeRecordView): EmployeeSummary {
  return {
    userId: record.userId,
    name: personName(record.user),
    email: record.user.email,
    designation: record.user.designation,
    role: record.user.role,
    accountStatus: record.user.status,
    employeeCode: record.employeeCode,
    department: record.department,
    employmentType: record.employmentType,
    employmentStatus: record.employmentStatus,
    joiningDate: record.joiningDate ? record.joiningDate.toISOString().slice(0, 10) : null,
    reportsTo: record.reportsTo
      ? { userId: record.reportsTo.userId, name: personName(record.reportsTo.user) }
      : null,
    shift: record.user.shift?.name ?? null,
  }
}

export async function listEmployeeSummaries(): Promise<EmployeeSummary[]> {
  const records: EmployeeRecordView[] = await listEmployeeRecords()
  return records.map(toEmployeeSummary)
}
