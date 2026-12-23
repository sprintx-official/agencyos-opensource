import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'

vi.mock('../../../shared/socket', () => ({
  getIO: () => ({}),
}))

const dispatchMock = vi.fn()
vi.mock('../../notifications/notification-dispatcher', () => ({
  dispatch: (...args: unknown[]) => dispatchMock(...args),
}))

import { processAttendanceCheckoutReminders } from '../attendance-checkout-reminders'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

let userId: string

beforeAll(async () => {
  const u = await prisma.user.create({
    data: {
      email: `cron-${Date.now()}@test.local`,
      firstName: 'C',
      lastName: 'R',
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
  dispatchMock.mockClear()
})

function callsForUser(uid: string) {
  return dispatchMock.mock.calls.filter((c) => {
    const recipients = (c[1] as { recipientIds?: string[] } | undefined)?.recipientIds
    return Array.isArray(recipients) && recipients.includes(uid)
  })
}

describe('processAttendanceCheckoutReminders', () => {
  it('does not fire for records under 8h old', async () => {
    await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date(),
        status: 'OPEN',
        checkedInAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      },
    })
    await processAttendanceCheckoutReminders()
    expect(callsForUser(userId)).toHaveLength(0)
  })

  it('fires once for records past 8h, sets reminderSentAt', async () => {
    const r = await prisma.attendanceRecord.create({
      data: {
        userId,
        date: new Date(),
        status: 'OPEN',
        checkedInAt: new Date(Date.now() - 9 * 60 * 60 * 1000),
      },
    })
    await processAttendanceCheckoutReminders()
    expect(callsForUser(userId)).toHaveLength(1)
    const after = await prisma.attendanceRecord.findUnique({ where: { id: r.id } })
    expect(after?.reminderSentAt).not.toBeNull()
    await processAttendanceCheckoutReminders()
    expect(callsForUser(userId)).toHaveLength(1)
  })
})
