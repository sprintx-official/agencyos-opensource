import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { getBalance } from '../leaves.service'
import { listAllocations, upsertAllocation } from '../leaves.admin.service'
import { createApprovedLeave } from '../leaves.admin-approved.service'
import { createDeduction, deleteDeduction, listDeductions } from '../leave-deduction.service'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

let actorId: string
let userId: string

async function cleanup() {
  await prisma.leaveDeduction.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveAllocation.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.activityLog.deleteMany({
    where: { userId: requireId(actorId), entityId: requireId(userId) },
  })
}

beforeAll(async () => {
  const suffix = Date.now()
  const [actor, user] = await Promise.all([
    prisma.user.create({
      data: {
        email: `deduction-actor-${suffix}@test.local`,
        firstName: 'HR',
        lastName: 'Actor',
        role: 'HR',
        passwordHash: 'x',
      },
    }),
    prisma.user.create({
      data: {
        email: `deduction-user-${suffix}@test.local`,
        firstName: 'Leave',
        lastName: 'User',
        role: 'BUILDER',
        passwordHash: 'x',
      },
    }),
  ])
  actorId = actor.id
  userId = user.id
})

beforeEach(cleanup)

afterAll(async () => {
  await cleanup()
  await prisma.user.deleteMany({ where: { id: { in: requireIds(actorId, userId) } } })
  await prisma.$disconnect()
})

describe('leave deductions', () => {
  it('lowers the balance for the deduction year and type only', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'ANNUAL', totalDays: 10 },
    })
    const row = await createDeduction(
      { userId, type: 'ANNUAL', days: 1, date: '2026-11-30', reason: '3 short leaves' },
      actorId,
    )
    expect(row).toMatchObject({ days: 1, date: '2026-11-30', createdByName: 'HR Actor' })
    await createDeduction(
      { userId, type: 'ANNUAL', days: 1, date: '2027-01-05', reason: 'next year' },
      actorId,
    )

    const annual = (await getBalance(userId, 2026)).buckets.find((b) => b.type === 'ANNUAL')
    expect(annual).toMatchObject({ allocated: 10, used: 1, remaining: 9 })
    const casual = (await getBalance(userId, 2026)).buckets.find((b) => b.type === 'CASUAL')
    expect(casual?.used).toBe(0)
    const allocation = (await listAllocations(userId, 2026)).find((a) => a.type === 'ANNUAL')
    expect(allocation).toMatchObject({ used: 1, remaining: 9 })
    expect(await listDeductions(userId)).toHaveLength(2)

    await deleteDeduction(row.id)
    const after = (await getBalance(userId, 2026)).buckets.find((b) => b.type === 'ANNUAL')
    expect(after).toMatchObject({ used: 0, remaining: 10 })
  })

  it('keeps a used override exact when deductions exist', async () => {
    await createDeduction(
      { userId, type: 'ANNUAL', days: 2, date: '2026-03-01', reason: 'cut' },
      actorId,
    )
    const saved = await upsertAllocation({
      userId,
      year: 2026,
      type: 'ANNUAL',
      totalDays: 10,
      used: 3,
      note: null,
    })
    expect(saved).toMatchObject({ used: 3, remaining: 7 })
  })

  it('makes a later admin leave unpaid when deductions used up the balance', async () => {
    await prisma.leaveAllocation.create({
      data: { userId, year: 2026, type: 'ANNUAL', totalDays: 1 },
    })
    await createDeduction(
      { userId, type: 'ANNUAL', days: 1, date: '2026-09-01', reason: 'cut' },
      actorId,
    )
    const leave = await createApprovedLeave(actorId, {
      userId,
      type: 'ANNUAL',
      kind: 'FULL_DAY',
      startDate: '2026-09-14',
      endDate: '2026-09-14',
      reason: 'Trip',
    })
    expect(leave.isUnpaid).toBe(true)
  })

  it('rejects an unknown employee and an unknown deduction', async () => {
    await expect(
      createDeduction(
        {
          userId: '00000000-0000-4000-8000-000000000000',
          type: 'ANNUAL',
          days: 1,
          date: '2026-09-01',
          reason: 'cut',
        },
        actorId,
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(deleteDeduction('00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
