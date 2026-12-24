import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import {
  createEmployeeRecord,
  updateEmployeeRecord,
  EmployeeServiceError,
} from './employees.service'
import { requireIds } from '../../shared/lib/test-cleanup-guard'

let actorUserId: string
let leadUserId: string
let midUserId: string
let reportUserId: string
let spareUserId: string
let spare2UserId: string
let leadEmployeeId: string
let midEmployeeId: string
let reportEmployeeId: string
let stamp: number

beforeAll(async () => {
  stamp = Date.now()
  const mk = (name: string) =>
    prisma.user.create({
      data: {
        email: `rt-${name}-${stamp}@test.local`,
        firstName: 'Rt',
        lastName: name,
        role: 'BUILDER',
        passwordHash: 'x',
      },
    })
  const [actor, lead, mid, report, spare, spare2] = await Promise.all([
    mk('Actor'),
    mk('Lead'),
    mk('Mid'),
    mk('Report'),
    mk('Spare'),
    mk('Spare2'),
  ])
  actorUserId = actor.id
  leadUserId = lead.id
  midUserId = mid.id
  reportUserId = report.id
  spareUserId = spare.id
  spare2UserId = spare2.id
  const mkEmp = (userId: string, code: string) =>
    prisma.employeeHrProfile.create({
      data: {
        userId,
        employeeCode: code,
        employmentType: 'PERMANENT',
        employmentStatus: 'ACTIVE',
        createdById: userId,
      },
    })
  const [leadEmp, midEmp, reportEmp] = await Promise.all([
    mkEmp(lead.id, `RT-L-${stamp}`),
    mkEmp(midUserId, `RT-M-${stamp}`),
    mkEmp(reportUserId, `RT-R-${stamp}`),
  ])
  leadEmployeeId = leadEmp.id
  midEmployeeId = midEmp.id
  reportEmployeeId = reportEmp.id
})

afterAll(async () => {
  await prisma.employeeHrProfile.updateMany({
    where: { id: { in: requireIds(leadEmployeeId, midEmployeeId, reportEmployeeId) } },
    data: { reportsToId: null },
  })
  await prisma.employeeHrProfile.deleteMany({
    where: { id: { in: requireIds(leadEmployeeId, midEmployeeId, reportEmployeeId) } },
  })
  await prisma.employeeHrProfile.deleteMany({
    where: { userId: { in: requireIds(spareUserId, spare2UserId) } },
  })
  await prisma.user.deleteMany({
    where: {
      id: {
        in: requireIds(actorUserId, midUserId, reportUserId, leadUserId, spareUserId, spare2UserId),
      },
    },
  })
  await prisma.$disconnect()
})

const actor = () => ({ userId: actorUserId, role: 'OWNER' })

describe('updateEmployeeRecord reportsToId', () => {
  it('points an employee at another employee record', async () => {
    await updateEmployeeRecord(reportUserId, { reportsToId: midEmployeeId }, actor())
    const row = await prisma.employeeHrProfile.findUnique({ where: { id: reportEmployeeId } })
    expect(row?.reportsToId).toBe(midEmployeeId)
  })

  it('clears the manager with null', async () => {
    await updateEmployeeRecord(reportUserId, { reportsToId: null }, actor())
    const row = await prisma.employeeHrProfile.findUnique({ where: { id: reportEmployeeId } })
    expect(row?.reportsToId).toBeNull()
  })

  it('refuses a self-reference', async () => {
    await expect(
      updateEmployeeRecord(reportUserId, { reportsToId: reportEmployeeId }, actor()),
    ).rejects.toThrow(/themselves/i)
  })

  it('refuses an unknown employee record', async () => {
    await expect(
      updateEmployeeRecord(reportUserId, { reportsToId: 'nope-not-a-uuid' }, actor()),
    ).rejects.toBeInstanceOf(EmployeeServiceError)
  })

  it('refuses a reporting cycle', async () => {
    await updateEmployeeRecord(midUserId, { reportsToId: reportEmployeeId }, actor())
    try {
      await expect(
        updateEmployeeRecord(reportUserId, { reportsToId: midEmployeeId }, actor()),
      ).rejects.toThrow(/cycle/i)
    } finally {
      await prisma.employeeHrProfile.update({
        where: { id: midEmployeeId },
        data: { reportsToId: null },
      })
    }
  })
})

describe('createEmployeeRecord reportsToId', () => {
  const baseInput = (userId: string, code: string) => ({
    userId,
    employeeCode: code,
    employmentType: 'PERMANENT' as const,
    employmentStatus: 'ACTIVE' as const,
  })

  it('sets the manager while creating the employee record', async () => {
    const created = await createEmployeeRecord(
      { ...baseInput(spareUserId, `RT-C-${stamp}`), reportsToId: midEmployeeId },
      actorUserId,
    )
    expect(created.reportsToId).toBe(midEmployeeId)
  })

  it('refuses a manager that has no employee record', async () => {
    await expect(
      createEmployeeRecord(
        { ...baseInput(spare2UserId, `RT-C2-${stamp}`), reportsToId: reportUserId },
        actorUserId,
      ),
    ).rejects.toThrow(/no employee record/i)
  })
})
