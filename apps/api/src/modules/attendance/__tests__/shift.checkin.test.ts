import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { checkIn } from '../attendance.service'
import { createShift } from '../shift.service'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

let userId: string
let shiftId: string

beforeAll(async () => {
  const shift = await createShift({
    name: 'Builder Day Test',
    startTime: '11:00',
    endTime: '20:00',
    graceMinutes: 20,
    workingDays: [1, 2, 3, 4, 5],
    isActive: true,
  })
  shiftId = shift.id
  const u = await prisma.user.create({
    data: {
      email: `shift-test-${Date.now()}@x.com`,
      passwordHash: 'x',
      firstName: 'Shift',
      lastName: 'Test',
      role: 'BUILDER',
      shiftId,
    },
  })
  userId = u.id
})

afterAll(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.shift.delete({ where: { id: shiftId } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('checkIn with shift', () => {
  it('snapshots expectedStart/End/grace and marks not late within grace', async () => {
    // Wed 2026-05-20, 11:15 in UTC+5 → 06:15 UTC
    vi.setSystemTime(new Date('2026-05-20T06:15:00.000Z'))
    const rec = await checkIn(userId, 'OFFICE')
    expect(rec.expectedStart).toBe('11:00')
    expect(rec.expectedEnd).toBe('20:00')
    expect(rec.graceMinutesApplied).toBe(20)
    expect(rec.isLate).toBe(false)
    expect(rec.lateMinutes).toBe(0)
  })

  it('marks isLate=true and lateMinutes>0 past grace', async () => {
    // Wed 2026-05-20, 11:23 UTC+5 → 06:23 UTC. Grace decides lateness; duration starts at 11:00.
    vi.setSystemTime(new Date('2026-05-20T06:23:00.000Z'))
    const rec = await checkIn(userId, 'OFFICE')
    expect(rec.isLate).toBe(true)
    expect(rec.lateMinutes).toBe(23)
  })

  it('does not mark late when user has no shift', async () => {
    vi.setSystemTime(new Date('2026-05-20T06:23:00.000Z'))
    await prisma.user.update({ where: { id: userId }, data: { shiftId: null } })
    const rec = await checkIn(userId, 'OFFICE')
    expect(rec.isLate).toBe(false)
    expect(rec.lateMinutes).toBe(0)
    expect(rec.expectedStart).toBeNull()
    // Restore for the next test
    await prisma.user.update({ where: { id: userId }, data: { shiftId } })
  })

  it('does not mark late on an off-day', async () => {
    // Sat 2026-05-23, 12:00 UTC+5 → 07:00 UTC
    vi.setSystemTime(new Date('2026-05-23T07:00:00.000Z'))
    const rec = await checkIn(userId, 'OFFICE')
    expect(rec.isLate).toBe(false)
    expect(rec.expectedStart).toBeNull()
  })
})
