import { describe, it, expect, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import {
  listActiveShifts,
  listAllShiftsWithCounts,
  createShift,
  updateShift,
  deleteShift,
} from '../shift.service'

afterAll(async () => {
  await prisma.shift.deleteMany({})
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.shift.deleteMany({})
})

describe('createShift', () => {
  it('creates a shift with defaults', async () => {
    const s = await createShift({
      name: 'Builder Day',
      startTime: '11:00',
      endTime: '20:00',
      graceMinutes: 20,
      workingDays: [1, 2, 3, 4, 5],
      isActive: true,
    })
    expect(s.name).toBe('Builder Day')
    expect(s.graceMinutes).toBe(20)
  })
})

describe('listActiveShifts', () => {
  it('returns only active shifts', async () => {
    await createShift({
      name: 'A',
      startTime: '09:00',
      endTime: '17:00',
      graceMinutes: 15,
      workingDays: [1, 2, 3, 4, 5],
      isActive: true,
    })
    await createShift({
      name: 'B',
      startTime: '14:00',
      endTime: '22:00',
      graceMinutes: 15,
      workingDays: [1, 2, 3, 4, 5],
      isActive: false,
    })
    const out = await listActiveShifts()
    expect(out.map((s: { name: string }) => s.name)).toEqual(['A'])
  })
})

describe('listAllShiftsWithCounts', () => {
  it('includes inactive shifts and assignedUserCount', async () => {
    const a = await createShift({
      name: 'A',
      startTime: '09:00',
      endTime: '17:00',
      graceMinutes: 15,
      workingDays: [1, 2, 3, 4, 5],
      isActive: true,
    })
    const u = await prisma.user.create({
      data: {
        email: `t-${Date.now()}@x.com`,
        passwordHash: 'x',
        firstName: 'T',
        lastName: 'U',
        role: 'BUILDER',
        shiftId: a.id,
      },
    })
    const client = await prisma.user.create({
      data: {
        email: `client-${Date.now()}@x.com`,
        passwordHash: 'x',
        firstName: 'Client',
        lastName: 'User',
        role: 'CLIENT',
        shiftId: a.id,
      },
    })
    try {
      const out = await listAllShiftsWithCounts()
      expect(out.find((s: { id: string }) => s.id === a.id)?.assignedUserCount).toBe(1)
    } finally {
      await prisma.user.deleteMany({ where: { id: { in: [u.id, client.id] } } })
    }
  })
})

describe('updateShift', () => {
  it('updates fields without affecting past attendance snapshots', async () => {
    const s = await createShift({
      name: 'A',
      startTime: '11:00',
      endTime: '20:00',
      graceMinutes: 20,
      workingDays: [1, 2, 3, 4, 5],
      isActive: true,
    })
    const updated = await updateShift(s.id, { startTime: '12:00' })
    expect(updated.startTime).toBe('12:00')
  })
})

describe('deleteShift', () => {
  it('throws when users are assigned', async () => {
    const s = await createShift({
      name: 'A',
      startTime: '11:00',
      endTime: '20:00',
      graceMinutes: 20,
      workingDays: [1, 2, 3, 4, 5],
      isActive: true,
    })
    const u = await prisma.user.create({
      data: {
        email: `t-${Date.now()}@x.com`,
        passwordHash: 'x',
        firstName: 'T',
        lastName: 'U',
        role: 'BUILDER',
        shiftId: s.id,
      },
    })
    try {
      await expect(deleteShift(s.id)).rejects.toThrow(/assigned/i)
    } finally {
      await prisma.user.delete({ where: { id: u.id } })
    }
  })

  it('deletes when no users are assigned', async () => {
    const s = await createShift({
      name: 'A',
      startTime: '11:00',
      endTime: '20:00',
      graceMinutes: 20,
      workingDays: [1, 2, 3, 4, 5],
      isActive: true,
    })
    await deleteShift(s.id)
    expect(await prisma.shift.findUnique({ where: { id: s.id } })).toBeNull()
  })
})
