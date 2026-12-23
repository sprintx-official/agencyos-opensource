import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { applyLeave, listInbox } from '../leaves.service'
import {
  approveRequest,
  managerApproveRequest,
  managerRejectRequest,
} from '../leaves.approval.service'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

let userId: string
let managerId: string
let hrId: string
let userProfileId: string
let managerProfileId: string

beforeAll(async () => {
  const stamp = Date.now()
  const mk = (name: string, role: 'BUILDER' | 'HR') =>
    prisma.user.create({
      data: {
        email: `ma-${name}-${stamp}@test.local`,
        firstName: 'Ma',
        lastName: name,
        role,
        passwordHash: 'x',
      },
    })
  const [user, manager, hr] = await Promise.all([
    mk('User', 'BUILDER'),
    mk('Manager', 'BUILDER'),
    mk('Hr', 'HR'),
  ])
  userId = user.id
  managerId = manager.id
  hrId = hr.id
  const userProfile = await prisma.employeeHrProfile.create({
    data: {
      userId,
      employeeCode: `MA-U-${stamp}`,
      employmentType: 'PERMANENT',
      employmentStatus: 'ACTIVE',
      createdById: userId,
    },
  })
  const managerProfile = await prisma.employeeHrProfile.create({
    data: {
      userId: managerId,
      employeeCode: `MA-M-${stamp}`,
      employmentType: 'PERMANENT',
      employmentStatus: 'ACTIVE',
      createdById: userId,
    },
  })
  userProfileId = userProfile.id
  managerProfileId = managerProfile.id
})

afterAll(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.employeeHrProfile.updateMany({
    where: { id: requireId(userProfileId) },
    data: { reportsToId: null },
  })
  await prisma.employeeHrProfile.deleteMany({
    where: { id: { in: requireIds(userProfileId, managerProfileId) } },
  })
  await prisma.user.deleteMany({ where: { id: { in: requireIds(userId, managerId, hrId) } } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.leaveRequest.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.employeeHrProfile.update({
    where: { id: userProfileId },
    data: { reportsToId: managerProfileId },
  })
})

const apply = () =>
  applyLeave(userId, {
    type: 'ANNUAL',
    kind: 'FULL_DAY',
    startDate: '2026-06-01',
    endDate: '2026-06-01',
    reason: 'test',
  })

describe('applyLeave manager snapshot', () => {
  it('stores the requester manager on the request', async () => {
    const created = await apply()
    const row = await prisma.leaveRequest.findUnique({ where: { id: created.id } })
    expect(row?.managerUserId).toBe(managerId)
    expect(created.stage).toBe('AWAITING_MANAGER')
  })

  it('leaves the manager empty when the requester has none', async () => {
    await prisma.employeeHrProfile.update({
      where: { id: userProfileId },
      data: { reportsToId: null },
    })
    const created = await apply()
    const row = await prisma.leaveRequest.findUnique({ where: { id: created.id } })
    expect(row?.managerUserId).toBeNull()
    expect(created.stage).toBe('AWAITING_HR')
  })

  it('ignores a manager whose account is not active', async () => {
    await prisma.user.update({ where: { id: managerId }, data: { status: 'INACTIVE' } })
    try {
      const created = await apply()
      const row = await prisma.leaveRequest.findUnique({ where: { id: created.id } })
      expect(row?.managerUserId).toBeNull()
    } finally {
      await prisma.user.update({ where: { id: managerId }, data: { status: 'ACTIVE' } })
    }
  })
})

describe('managerApproveRequest', () => {
  it('records the endorsement without approving or touching attendance', async () => {
    const req = await apply()
    const after = await managerApproveRequest(managerId, req.id)

    expect(after.status).toBe('PENDING')
    expect(after.stage).toBe('AWAITING_HR')
    expect(after.managerApprovedById).toBe(managerId)
    expect(after.managerApprovedAt).not.toBeNull()

    expect(await prisma.attendanceRecord.count({ where: { userId } })).toBe(0)
  })

  it('refuses a caller who is not the snapshot manager', async () => {
    const req = await apply()
    await expect(managerApproveRequest(hrId, req.id)).rejects.toThrow(/cannot endorse/i)
  })

  it('refuses a second endorsement', async () => {
    const req = await apply()
    await managerApproveRequest(managerId, req.id)
    await expect(managerApproveRequest(managerId, req.id)).rejects.toThrow(/already/i)
  })

  it('refuses when the request has no manager', async () => {
    await prisma.employeeHrProfile.update({
      where: { id: userProfileId },
      data: { reportsToId: null },
    })
    const req = await apply()
    await expect(managerApproveRequest(managerId, req.id)).rejects.toThrow(/no manager/i)
  })
})

describe('managerRejectRequest', () => {
  it('rejects the request and stores the manager note', async () => {
    const req = await apply()
    const after = await managerRejectRequest(managerId, req.id, 'peak delivery week')
    expect(after.status).toBe('REJECTED')
    expect(after.managerDecisionNote).toBe('peak delivery week')
    expect(await prisma.attendanceRecord.count({ where: { userId } })).toBe(0)
  })
})

describe('final approval after endorsement', () => {
  it('approves only once HR signs off, creating attendance then', async () => {
    const req = await apply()
    await managerApproveRequest(managerId, req.id)

    expect(await prisma.attendanceRecord.count({ where: { userId } })).toBe(0)

    const after = await approveRequest(hrId, req.id)
    expect(after.status).toBe('APPROVED')
    expect(await prisma.attendanceRecord.count({ where: { userId } })).toBe(1)
  })

  it('lets HR override before the manager endorses', async () => {
    const req = await apply()
    const after = await approveRequest(hrId, req.id)
    expect(after.status).toBe('APPROVED')
    expect(after.managerApprovedById).toBeNull()
  })

  it('lets HR override a manager rejection', async () => {
    const req = await apply()
    await managerRejectRequest(managerId, req.id, 'no')
    const after = await approveRequest(hrId, req.id)
    expect(after.status).toBe('APPROVED')
  })

  it('refuses a manager trying to give final approval', async () => {
    const req = await apply()
    await expect(approveRequest(managerId, req.id)).rejects.toThrow(/cannot decide/i)
  })

  it('refuses self-approval by an HR requester', async () => {
    const own = await prisma.leaveRequest.create({
      data: {
        userId: hrId,
        type: 'ANNUAL',
        kind: 'FULL_DAY',
        startDate: new Date('2026-06-02'),
        endDate: new Date('2026-06-02'),
        totalDays: 1,
        reason: 'test',
        status: 'PENDING',
      },
    })
    try {
      await expect(approveRequest(hrId, own.id)).rejects.toThrow(/your own/i)
    } finally {
      await prisma.leaveRequest.delete({ where: { id: own.id } })
    }
  })
})

describe('listInbox', () => {
  it('shows the manager their report waiting on endorsement', async () => {
    const req = await apply()
    const rows = await listInbox(managerId, {})
    expect(rows.map((r) => r.id)).toContain(req.id)
  })

  it('drops an endorsed request from the manager queue', async () => {
    const req = await apply()
    await managerApproveRequest(managerId, req.id)
    const rows = await listInbox(managerId, {})
    expect(rows.map((r) => r.id)).not.toContain(req.id)
  })

  it('keeps an endorsed request visible to HR', async () => {
    const req = await apply()
    await managerApproveRequest(managerId, req.id)
    const rows = await listInbox(hrId, {})
    expect(rows.map((r) => r.id)).toContain(req.id)
  })

  it('shows HR a request whose manager has not acted', async () => {
    const req = await apply()
    const rows = await listInbox(hrId, {})
    expect(rows.map((r) => r.id)).toContain(req.id)
  })
})
