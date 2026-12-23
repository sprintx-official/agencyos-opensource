import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import {
  getMyToday,
  todayLocalDate,
  checkIn,
  startBreak,
  endBreak,
  checkOut,
} from '../attendance.service'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

let userId: string

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      email: `att-${Date.now()}@test.local`,
      firstName: 'A',
      lastName: 'T',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = user.id
})

afterAll(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
})

describe('getMyToday', () => {
  it('returns null when no record exists for today', async () => {
    expect(await getMyToday(userId)).toBeNull()
  })

  it('returns the OPEN record with segments and breaks', async () => {
    const date = todayLocalDate()
    const rec = await prisma.attendanceRecord.create({
      data: {
        userId,
        date,
        status: 'OPEN',
        checkedInAt: new Date(),
        segments: { create: [{ location: 'OFFICE', startedAt: new Date() }] },
      },
      include: { segments: true, breaks: true },
    })
    const got = await getMyToday(userId)
    expect(got?.id).toBe(rec.id)
    expect(got?.segments).toHaveLength(1)
    expect(got?.totals.officeMs).toBeGreaterThanOrEqual(0)
  })
})

describe('checkIn', () => {
  it('creates an OPEN record with one OFFICE segment', async () => {
    const r = await checkIn(userId, 'OFFICE')
    expect(r.status).toBe('OPEN')
    expect(r.segments).toHaveLength(1)
    expect(r.segments[0].location).toBe('OFFICE')
  })

  it('rejects a second check-in on the same day', async () => {
    await checkIn(userId, 'REMOTE')
    await expect(checkIn(userId, 'OFFICE')).rejects.toThrow(/ALREADY_CHECKED_IN/)
  })

  it('surfaces ALREADY_CHECKED_IN when two concurrent check-ins race', async () => {
    const results = await Promise.allSettled([checkIn(userId, 'OFFICE'), checkIn(userId, 'REMOTE')])
    const fulfilled = results.filter((r) => r.status === 'fulfilled')
    const rejected = results.filter((r) => r.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    const err = (rejected[0] as PromiseRejectedResult).reason
    expect(String(err)).toMatch(/ALREADY_CHECKED_IN/)
    const rows = await prisma.attendanceRecord.findMany({ where: { userId } })
    expect(rows).toHaveLength(1)
  })
})

describe('startBreak', () => {
  it('closes the open segment and opens a break', async () => {
    await checkIn(userId, 'OFFICE')
    const r = await startBreak(userId)
    expect(r.breaks).toHaveLength(1)
    expect(r.breaks[0].endedAt).toBeNull()
    expect(r.segments[0].endedAt).not.toBeNull()
  })

  it('rejects when not checked in', async () => {
    await expect(startBreak(userId)).rejects.toThrow(/NOT_ON_DUTY/)
  })

  it('rejects when already on break', async () => {
    await checkIn(userId, 'OFFICE')
    await startBreak(userId)
    await expect(startBreak(userId)).rejects.toThrow(/NOT_ON_DUTY/)
  })
})

describe('endBreak', () => {
  it('closes the open break and opens a new segment with the chosen location', async () => {
    await checkIn(userId, 'OFFICE')
    await startBreak(userId)
    const r = await endBreak(userId, 'REMOTE')
    expect(r.breaks[0].endedAt).not.toBeNull()
    expect(r.segments).toHaveLength(2)
    expect(r.segments[1].location).toBe('REMOTE')
    expect(r.segments[1].endedAt).toBeNull()
  })

  it('rejects when not on a break', async () => {
    await checkIn(userId, 'OFFICE')
    await expect(endBreak(userId, 'OFFICE')).rejects.toThrow(/NOT_ON_BREAK/)
  })
})

describe('checkOut', () => {
  it('closes the open segment and the record', async () => {
    await checkIn(userId, 'OFFICE')
    const r = await checkOut(userId)
    expect(r.status).toBe('CLOSED')
    expect(r.checkedOutAt).not.toBeNull()
    expect(r.segments[0].endedAt).not.toBeNull()
  })

  it('closes an open break to checkout time when called from BREAK', async () => {
    await checkIn(userId, 'OFFICE')
    await startBreak(userId)
    const r = await checkOut(userId)
    expect(r.status).toBe('CLOSED')
    expect(r.breaks[0].endedAt).not.toBeNull()
    expect(r.segments).toHaveLength(1)
  })

  it('rejects when not checked in', async () => {
    await expect(checkOut(userId)).rejects.toThrow(/NOT_CHECKED_IN/)
  })
})
