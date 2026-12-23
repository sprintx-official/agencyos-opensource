import { describe, expect, it } from 'vitest'
import { createEmployeeRecordSchema, updateEmployeeRecordSchema } from './employees'

const hrOnly = {
  userId: '11111111-1111-4111-8111-111111111111',
  employeeCode: 'SPX001',
  cnic: null,
  ntn: null,
  joiningDate: '2026-08-03',
  department: 'Engineering',
  employmentType: 'PERMANENT',
  employmentStatus: 'ACTIVE',
  address: null,
  emergencyContactName: null,
  emergencyContactPhone: null,
}

describe('createEmployeeRecordSchema', () => {
  it('accepts an HR-only employee record with optional identifiers', () => {
    expect(createEmployeeRecordSchema.safeParse(hrOnly).success).toBe(true)
  })
})

describe('updateEmployeeRecordSchema', () => {
  it('accepts a destination user id for employee relinking', () => {
    const userId = '11111111-1111-4111-8111-111111111111'

    expect(updateEmployeeRecordSchema.parse({ userId }).userId).toBe(userId)
  })

  it('rejects an invalid destination user id', () => {
    expect(() => updateEmployeeRecordSchema.parse({ userId: 'wrong-user' })).toThrow()
  })
})
