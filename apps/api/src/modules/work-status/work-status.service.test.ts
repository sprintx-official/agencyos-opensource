import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { declareBench, syncWorkDayStatus, WorkStatusError } from './work-status.service'
import { addBenchForMember, reviewBenchRequest } from './work-status-bench.service'
import { requireId, requireIds } from '../../shared/lib/test-cleanup-guard'

let ownerId: string
let leadId: string
let memberId: string
let outsiderId: string
let teamId: string

const date = '2026-07-06'
const trackedDate = '2026-07-07'
const pendingDate = '2026-07-08'
const approvalDate = '2026-07-09'
const escalatedDate = '2026-07-10'

beforeAll(async () => {
  const ts = Date.now()
  const owner = await prisma.user.create({
    data: {
      email: `work-status-owner-${ts}@test.local`,
      firstName: 'Work',
      lastName: 'Owner',
      role: 'OWNER',
      passwordHash: 'x',
    },
  })
  const lead = await prisma.user.create({
    data: {
      email: `work-status-lead-${ts}@test.local`,
      firstName: 'Work',
      lastName: 'Lead',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  const member = await prisma.user.create({
    data: {
      email: `work-status-member-${ts}@test.local`,
      firstName: 'Work',
      lastName: 'Member',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  const outsider = await prisma.user.create({
    data: {
      email: `work-status-outsider-${ts}@test.local`,
      firstName: 'Work',
      lastName: 'Outsider',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  ownerId = owner.id
  leadId = lead.id
  memberId = member.id
  outsiderId = outsider.id
  const team = await prisma.team.create({
    data: {
      name: `Work Status ${ts}`,
      teamLeadId: leadId,
      createdById: ownerId,
      members: { create: [{ userId: memberId }] },
    },
  })
  teamId = team.id
})

afterAll(async () => {
  await prisma.benchRequest.deleteMany({ where: { userId: requireId(memberId) } })
  await prisma.timeEntry.deleteMany({ where: { userId: requireId(memberId) } })
  await prisma.workDayAuditEvent.deleteMany({
    where: { actorUserId: { in: requireIds(leadId, outsiderId) } },
  })
  await prisma.workDayStatus.deleteMany({ where: { userId: requireId(memberId) } })
  await prisma.team.deleteMany({ where: { id: requireId(teamId) } })
  await prisma.user.deleteMany({
    where: { id: { in: requireIds(ownerId, leadId, memberId, outsiderId) } },
  })
  await prisma.$disconnect()
})

describe('addBenchForMember', () => {
  it('lets a team lead add approved bench for their member', async () => {
    const status = await addBenchForMember({ userId: leadId, role: 'BUILDER' }, memberId, {
      date,
      hours: 3,
      reason: 'NO_ASSIGNED_WORK',
      note: 'No planned task today',
    })

    expect(status.approvedBenchHours).toBe(3)
    expect(status.missingHours).toBe(5)
    expect(status.benchRequests).toMatchObject([
      {
        userId: memberId,
        hours: 3,
        reason: 'NO_ASSIGNED_WORK',
        status: 'APPROVED',
      },
    ])
  }, 30000)

  it('rejects a non-lead adding bench for another user', async () => {
    await expect(
      addBenchForMember({ userId: outsiderId, role: 'BUILDER' }, memberId, {
        date,
        hours: 1,
        reason: 'OTHER',
        note: '',
      }),
    ).rejects.toBeInstanceOf(WorkStatusError)
  })

  it('rejects employee bench that exceeds remaining expected hours after tracked time', async () => {
    await prisma.timeEntry.create({
      data: { userId: memberId, date: new Date(`${trackedDate}T00:00:00.000Z`), hours: 7.5 },
    })

    await expect(
      declareBench(memberId, {
        date: trackedDate,
        hours: 1,
        reason: 'NO_ASSIGNED_WORK',
        note: '',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
  }, 30000)

  it('counts pending bench against remaining hours before a lead adds bench', async () => {
    await declareBench(memberId, {
      date: pendingDate,
      hours: 6,
      reason: 'WAITING_FOR_FEEDBACK',
      note: '',
    })

    await expect(
      addBenchForMember({ userId: leadId, role: 'BUILDER' }, memberId, {
        date: pendingDate,
        hours: 3,
        reason: 'OTHER',
        note: '',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
  }, 30000)

  it('rejects approval when tracked time later leaves less room than requested bench', async () => {
    const status = await declareBench(memberId, {
      date: approvalDate,
      hours: 2,
      reason: 'BLOCKED',
      note: '',
    })
    await prisma.timeEntry.create({
      data: { userId: memberId, date: new Date(`${approvalDate}T00:00:00.000Z`), hours: 7 },
    })

    await expect(
      reviewBenchRequest({ userId: leadId, role: 'BUILDER' }, status.benchRequests[0].id, {
        decision: 'approve',
        note: '',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
  }, 30000)

  it('preserves escalated review status while missing hours remain', async () => {
    const initial = await syncWorkDayStatus(memberId, escalatedDate)
    await prisma.workDayStatus.update({
      where: { id: initial.id },
      data: { reviewStatus: 'ESCALATED', escalatedAt: new Date() },
    })

    const status = await syncWorkDayStatus(memberId, escalatedDate)

    expect(status.reviewStatus).toBe('ESCALATED')
  }, 30000)
})
