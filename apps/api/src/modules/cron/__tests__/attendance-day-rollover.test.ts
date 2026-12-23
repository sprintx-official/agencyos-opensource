import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { todayLocalDate } from '../../attendance/attendance.service'
import { processAttendanceDayRollover } from '../attendance-day-rollover'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

let userId: string

beforeAll(async () => {
  const u = await prisma.user.create({
    data: {
      email: `rollover-${Date.now()}@test.local`,
      firstName: 'R',
      lastName: 'O',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = u.id
})

afterAll(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
})

describe('processAttendanceDayRollover', () => {
  it('flips yesterday open records to MISSED_CHECKOUT', async () => {
    const yesterday = new Date(todayLocalDate().getTime() - 24 * 60 * 60 * 1000)
    const rec = await prisma.attendanceRecord.create({
      data: {
        userId,
        date: yesterday,
        status: 'OPEN',
        checkedInAt: yesterday,
      },
    })
    await processAttendanceDayRollover()
    const after = await prisma.attendanceRecord.findUnique({ where: { id: rec.id } })
    expect(after?.status).toBe('MISSED_CHECKOUT')
    expect(after?.checkedOutAt).toBeNull()
  })

  it('leaves today open records alone', async () => {
    const today = todayLocalDate()
    const rec = await prisma.attendanceRecord.create({
      data: { userId, date: today, status: 'OPEN', checkedInAt: today },
    })
    await processAttendanceDayRollover()
    const after = await prisma.attendanceRecord.findUnique({ where: { id: rec.id } })
    expect(after?.status).toBe('OPEN')
  })
})
