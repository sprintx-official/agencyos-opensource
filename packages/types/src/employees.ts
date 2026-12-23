export type EmployeeEmploymentType = 'PERMANENT' | 'PROBATION' | 'INTERN'
export type EmployeeEmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED'

export interface EmployeeRecord {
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
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    phone: string | null
    designation: string | null
    role: string
    status: string
  }
}
