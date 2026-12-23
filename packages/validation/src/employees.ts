import { z } from 'zod'

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional()

export const employeeEmploymentTypeSchema = z.enum(['PERMANENT', 'PROBATION', 'INTERN'])
export const employeeEmploymentStatusSchema = z.enum([
  'ACTIVE',
  'ON_LEAVE',
  'RESIGNED',
  'TERMINATED',
])

const hrFields = {
  employeeCode: z.string().trim().min(2).max(50),
  cnic: optionalText(30),
  ntn: optionalText(30),
  joiningDate: z.iso.date().nullable().optional(),
  department: optionalText(100),
  employmentType: employeeEmploymentTypeSchema,
  employmentStatus: employeeEmploymentStatusSchema,
  address: optionalText(500),
  emergencyContactName: optionalText(100),
  emergencyContactPhone: optionalText(50),
}

export const createEmployeeRecordSchema = z.object({
  userId: z.string().uuid(),
  ...hrFields,
  designation: optionalText(100),
  reportsToId: z.string().uuid().nullable().optional(),
})

export const updateEmployeeRecordSchema = z.object({
  userId: z.string().uuid().optional(),
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  email: z.string().trim().email().optional(),
  phone: optionalText(50),
  designation: optionalText(100),
  reportsToId: z.string().uuid().nullable().optional(),
  ...Object.fromEntries(Object.entries(hrFields).map(([key, schema]) => [key, schema.optional()])),
})
