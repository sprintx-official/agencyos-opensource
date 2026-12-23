import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getWeeklyHours } from './hours-sheet.service'
import { requireId } from '../../shared/lib/test-cleanup-guard'

let userId: string
let workDayStatusId: string

const weekStart = '2026-07-06'
const approvedDate = new Date('2026-07-07T00:00:00.000Z')
const pendingDate = new Date('2026-07-08T00:00:00.000Z')

beforeAll(async () => {
  const ts = Date.now()
  const user = await prisma.user.create({
    data: {
      email: `hours-bench-${ts}@test.local`,
      firstName: 'Hours',
      lastName: 'Bench',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = user.id

  const status = await prisma.workDayStatus.create({
    data: {
      userId,
      date: approvedDate,
      expectedHours: 8,
      approvedWorkHours: 0,
      approvedBenchHours: 2,
      approvedLeaveHours: 0,
      missingHours: 6,
      status: 'MISSING',
      reviewStatus: 'PENDING',
    },
  })
  workDayStatusId = status.id

  await prisma.benchRequest.createMany({
    data: [
      {
        workDayStatusId,
        userId,
        date: approvedDate,
        hours: 2,
        reason: 'NO_ASSIGNED_WORK',
        status: 'APPROVED',
      },
      {
        workDayStatusId,
        userId,
        date: pendingDate,
        hours: 3,
        reason: 'WAITING_FOR_FEEDBACK',
        status: 'PENDING',
      },
    ],
  })
})

afterAll(async () => {
  await prisma.benchRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.workDayStatus.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.user.deleteMany({ where: { id: requireId(userId) } })
  await prisma.$disconnect()
})

describe('getWeeklyHours', () => {
  it('returns approved bench separately from tracked totals', async () => {
    const result = await getWeeklyHours(userId, weekStart)

    expect(result.weekTotal).toBe(0)
    expect(result.benchTotal).toBe(2)
    expect(result.benchDays).toMatchObject({ '2026-07-07': 2 })
    expect(result.benchDays['2026-07-08']).toBeUndefined()
  })
})
