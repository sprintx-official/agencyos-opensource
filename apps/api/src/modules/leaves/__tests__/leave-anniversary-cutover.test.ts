import { randomUUID } from 'node:crypto'
import { expect, it, vi } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import {
  listAnniversaryAllocations,
  upsertAnniversaryAllocation,
} from '../leave-anniversary-allocation'
import { approveRequest } from '../leaves.approval.service'
import { applyLeave, getBalanceOnDate } from '../leaves.service'

const date = (value: string) => new Date(value)

it('stages an opening balance and charges approved leave to the period containing its dates', async () => {
  const employeeId = randomUUID()
  const hrId = randomUUID()
  const ids = [employeeId, hrId]
  try {
    await prisma.user.createMany({
      data: [
        { id: employeeId, role: 'BUILDER' as const, firstName: 'Leave', lastName: 'Employee' },
        { id: hrId, role: 'HR' as const, firstName: 'Leave', lastName: 'Administrator' },
      ].map((person) => ({ ...person, email: `${person.id}@test.local`, passwordHash: 'x' })),
    })
    await prisma.employeeHrProfile.create({
      data: {
        userId: employeeId,
        employeeCode: employeeId,
        createdById: hrId,
        joiningDate: date('2024-08-19'),
      },
    })
    await prisma.leaveAllocation.create({
      data: { userId: employeeId, year: 2025, type: 'ANNUAL', totalDays: 20 },
    })

    vi.stubEnv('LEAVE_ANNIVERSARY_ENABLED', 'false')
    const locate = async (asOf: string) =>
      (await getBalanceOnDate(employeeId, date(asOf))).buckets.find((row) => row.type === 'ANNUAL')
    await upsertAnniversaryAllocation({
      userId: employeeId,
      periodStart: '2025-08-19',
      type: 'ANNUAL',
      totalDays: 12,
      used: 2,
    })
    expect(await locate('2025-12-31')).toMatchObject({ allocated: 20, used: 0, remaining: 20 })
    expect(await listAnniversaryAllocations(employeeId, date('2026-01-01'))).toMatchObject({
      active: false,
      periodStart: '2025-08-19',
      allocations: expect.arrayContaining([
        expect.objectContaining({
          type: 'ANNUAL',
          totalDays: 12,
          used: 2,
          remaining: 10,
        }),
      ]),
    })

    vi.stubEnv('LEAVE_ANNIVERSARY_ENABLED', 'true')
    const request = await applyLeave(employeeId, {
      kind: 'FULL_DAY',
      type: 'ANNUAL',
      startDate: '2025-12-31',
      endDate: '2026-01-01',
      reason: 'Family event',
    })
    expect(request.isUnpaid).toBe(false)
    expect(await approveRequest(hrId, request.id)).toMatchObject({
      status: 'APPROVED',
      isUnpaid: false,
    })
    expect(await locate('2026-01-01')).toMatchObject({ allocated: 12, used: 4, remaining: 8 })
    expect(await locate('2026-08-19')).toMatchObject({ allocated: 0, used: 0, remaining: 0 })
  } finally {
    vi.unstubAllEnvs()
    await prisma.attendanceRecord.deleteMany({ where: { userId: employeeId } })
    await prisma.activityLog.deleteMany({ where: { userId: { in: ids } } })
    await prisma.leaveRequest.deleteMany({ where: { userId: employeeId } })
    await prisma.anniversaryLeaveAllocation.deleteMany({ where: { userId: employeeId } })
    await prisma.leaveAllocation.deleteMany({ where: { userId: employeeId } })
    await prisma.employeeHrProfile.deleteMany({ where: { userId: employeeId } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
    await prisma.$disconnect()
  }
})
