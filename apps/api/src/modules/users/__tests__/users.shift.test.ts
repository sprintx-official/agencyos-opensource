import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { assignUserShift, bulkAssignUserShift } from '../users.service'
import { createShift } from '../../attendance/shift.service'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

let shiftId: string
const userIds: string[] = []
let clientId: string

beforeAll(async () => {
  const s = await createShift({
    name: 'X',
    startTime: '09:00',
    endTime: '17:00',
    graceMinutes: 15,
    workingDays: [1, 2, 3, 4, 5],
    isActive: true,
  })
  shiftId = s.id
  for (let i = 0; i < 3; i++) {
    const u = await prisma.user.create({
      data: {
        email: `shift-assign-${i}-${Date.now()}@x.com`,
        passwordHash: 'x',
        firstName: 'A',
        lastName: 'B',
        role: 'BUILDER',
      },
    })
    userIds.push(u.id)
  }
  const client = await prisma.user.create({
    data: {
      email: `shift-client-${Date.now()}@x.com`,
      passwordHash: 'x',
      firstName: 'Client',
      lastName: 'User',
      role: 'CLIENT',
    },
  })
  clientId = client.id
})

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: [...userIds, requireId(clientId)] } } })
  await prisma.shift.delete({ where: { id: shiftId } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.user.updateMany({
    where: { id: { in: [...userIds, requireId(clientId)] } },
    data: { shiftId: null },
  })
})

describe('assignUserShift', () => {
  it('sets the shift', async () => {
    const u = await assignUserShift(userIds[0], shiftId)
    expect(u.shiftId).toBe(shiftId)
    expect(u).not.toHaveProperty('passwordHash')
  })

  it('clears the shift when shiftId is null', async () => {
    await assignUserShift(userIds[0], shiftId)
    const u = await assignUserShift(userIds[0], null)
    expect(u.shiftId).toBeNull()
  })

  it('throws when shift does not exist', async () => {
    await expect(
      assignUserShift(userIds[0], '00000000-0000-0000-0000-000000000000'),
    ).rejects.toThrow()
  })

  it('rejects assigning a shift to a client', async () => {
    await expect(assignUserShift(clientId, shiftId)).rejects.toThrow(
      'Clients cannot be assigned shifts',
    )
  })

  it('allows clearing a client shift assignment', async () => {
    await prisma.user.update({ where: { id: clientId }, data: { shiftId } })
    const client = await assignUserShift(clientId, null)
    expect(client.shiftId).toBeNull()
  })
})

describe('bulkAssignUserShift', () => {
  it('assigns the shift to every userId', async () => {
    const count = await bulkAssignUserShift(userIds, shiftId)
    expect(count).toBe(3)
    const rows = await prisma.user.findMany({ where: { id: { in: userIds } } })
    expect(rows.every((r: { shiftId: string | null }) => r.shiftId === shiftId)).toBe(true)
  })

  it('clears the shift for all when shiftId is null', async () => {
    await bulkAssignUserShift(userIds, shiftId)
    await bulkAssignUserShift(userIds, null)
    const rows = await prisma.user.findMany({ where: { id: { in: userIds } } })
    expect(rows.every((r: { shiftId: string | null }) => r.shiftId === null)).toBe(true)
  })

  it('rejects a bulk assignment containing a client', async () => {
    await expect(bulkAssignUserShift([userIds[0], clientId], shiftId)).rejects.toThrow(
      'Clients cannot be assigned shifts',
    )
  })
})
