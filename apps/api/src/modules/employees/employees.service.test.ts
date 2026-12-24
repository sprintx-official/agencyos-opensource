import { describe, expect, it, vi } from 'vitest'
import {
  createEmployeeWithClient,
  deleteEmployeeWithClient,
  updateEmployeeWithClient,
} from './employees.service'

const input = {
  userId: 'user-1',
  employeeCode: 'SPX001',
  cnic: null,
  ntn: null,
  joiningDate: '2026-08-03',
  department: 'Engineering',
  employmentType: 'PERMANENT' as const,
  employmentStatus: 'ACTIVE' as const,
  address: null,
  emergencyContactName: null,
  emergencyContactPhone: null,
}

function client() {
  const tx = {
    employeeHrProfile: { create: vi.fn().mockResolvedValue({ id: 'hr-1' }) },
    activityLog: { create: vi.fn().mockResolvedValue({ id: 'audit-1' }) },
  }
  return {
    tx,
    prisma: {
      user: { findFirst: vi.fn().mockResolvedValue({ id: 'user-1' }) },
      employeeHrProfile: { findFirst: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn(async (action: (value: typeof tx) => unknown) => action(tx)),
    },
  }
}

describe('createEmployeeWithClient', () => {
  it('creates an employee record and writes an audit event', async () => {
    const value = client()
    await createEmployeeWithClient(value.prisma as never, input, 'actor-1')
    expect(value.tx.employeeHrProfile.create).toHaveBeenCalledOnce()
    expect(value.tx.activityLog.create).toHaveBeenCalledOnce()
  })
})

function employeeClient() {
  const tx = {
    user: {
      findFirst: vi.fn().mockResolvedValue({ id: 'correct-user' }),
      update: vi.fn().mockResolvedValue({ id: 'correct-user' }),
      delete: vi.fn(),
    },
    employeeHrProfile: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'hr-1',
        userId: 'wrong-user',
        employeeCode: 'SPX001',
      }),
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockResolvedValue({
        id: 'hr-1',
        userId: 'correct-user',
        employeeCode: 'SPX001',
      }),
      delete: vi.fn().mockResolvedValue({
        id: 'hr-1',
        userId: 'wrong-user',
        employeeCode: 'SPX001',
      }),
    },
    activityLog: { create: vi.fn().mockResolvedValue({ id: 'audit-1' }) },
  }
  return {
    tx,
    prisma: { $transaction: vi.fn(async (action: (value: typeof tx) => unknown) => action(tx)) },
  }
}

describe('updateEmployeeWithClient', () => {
  it('relinks an employee to an eligible user', async () => {
    const value = employeeClient()

    await updateEmployeeWithClient(
      value.prisma as never,
      'wrong-user',
      { userId: 'correct-user' },
      { userId: 'actor-1', role: 'HR' },
    )

    expect(value.tx.employeeHrProfile.update).toHaveBeenCalledWith({
      where: { userId: 'wrong-user' },
      data: { userId: 'correct-user' },
    })
    expect(value.tx.activityLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        description: 'Relinked employee record SPX001 from wrong-user to correct-user',
      }),
    })
  })

  it('rejects an ineligible or already-linked destination', async () => {
    const ineligible = employeeClient()
    ineligible.tx.user.findFirst.mockResolvedValue(null)
    await expect(
      updateEmployeeWithClient(
        ineligible.prisma as never,
        'wrong-user',
        { userId: 'correct-user' },
        { userId: 'actor-1', role: 'HR' },
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })

    const linked = employeeClient()
    linked.tx.employeeHrProfile.findFirst.mockResolvedValue({ id: 'hr-2' })
    await expect(
      updateEmployeeWithClient(
        linked.prisma as never,
        'wrong-user',
        { userId: 'correct-user' },
        { userId: 'actor-1', role: 'HR' },
      ),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})

describe('deleteEmployeeWithClient', () => {
  it('deletes only the employee record and writes an audit event', async () => {
    const value = employeeClient()

    const deleted = await deleteEmployeeWithClient(value.prisma as never, 'wrong-user', 'actor-1')

    expect(value.tx.employeeHrProfile.delete).toHaveBeenCalledWith({
      where: { userId: 'wrong-user' },
    })
    expect(value.tx.user.delete).not.toHaveBeenCalled()
    expect(value.tx.activityLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        description: 'Deleted employee record SPX001 linked to wrong-user',
      }),
    })
    expect(deleted).toMatchObject({ userId: 'wrong-user', employeeCode: 'SPX001' })
  })

  it('rejects deletion when the employee record does not exist', async () => {
    const value = employeeClient()
    value.tx.employeeHrProfile.findUnique.mockResolvedValue(null)

    await expect(
      deleteEmployeeWithClient(value.prisma as never, 'missing-user', 'actor-1'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})
