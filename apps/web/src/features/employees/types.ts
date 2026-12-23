export type EmployeeEmploymentType = 'PERMANENT' | 'PROBATION' | 'INTERN'
export type EmployeeEmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED'

export type EmployeeUserOption = {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string | null
  designation: string | null
  role: string
}

export type EmployeeRecord = {
  id: string
  userId: string
  employeeCode: string
  cnic: string | null
  ntn: string | null
  joiningDate: string | null
  department: string | null
  employmentType: EmployeeEmploymentType
  employmentStatus: EmployeeEmploymentStatus
  address: string | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  reportsToId: string | null
  reportsTo: {
    id: string
    userId: string
    user: { firstName: string; lastName: string }
  } | null
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    phone: string | null
    designation: string | null
    avatarUrl: string | null
    role: string
    status: string
    shift: { id: string; name: string; startTime: string; endTime: string } | null
  }
}

export type EmployeeCreateInput = {
  userId: string
  employeeCode: string
  cnic: string | null
  ntn: string | null
  joiningDate: string | null
  department: string | null
  designation?: string | null
  employmentType: EmployeeEmploymentType
  employmentStatus: EmployeeEmploymentStatus
  address: string | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  reportsToId: string | null
}
