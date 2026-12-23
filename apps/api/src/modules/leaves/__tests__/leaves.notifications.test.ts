import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LeaveRequestDTO } from '@agencyos/types'

interface FakeUser {
  id: string
  email: string
  firstName: string
  lastName: string
  role: string
  status: string
  deletedAt: Date | null
  teamLeadId: string | null
}

const USERS: FakeUser[] = [
  {
    id: 'lead-1',
    email: 'lead@test.local',
    firstName: 'Lead',
    lastName: 'One',
    role: 'BUILDER',
    status: 'ACTIVE',
    deletedAt: null,
    teamLeadId: null,
  },
  {
    id: 'report-1',
    email: 'report@test.local',
    firstName: 'Report',
    lastName: 'One',
    role: 'BUILDER',
    status: 'ACTIVE',
    deletedAt: null,
    teamLeadId: 'lead-1',
  },
  {
    id: 'leadless-1',
    email: 'leadless@test.local',
    firstName: 'Leadless',
    lastName: 'One',
    role: 'BUILDER',
    status: 'ACTIVE',
    deletedAt: null,
    teamLeadId: null,
  },
  {
    id: 'hr-1',
    email: 'hr@test.local',
    firstName: 'Hr',
    lastName: 'One',
    role: 'HR',
    status: 'ACTIVE',
    deletedAt: null,
    teamLeadId: null,
  },
  {
    id: 'owner-1',
    email: 'owner@test.local',
    firstName: 'Owner',
    lastName: 'One',
    role: 'OWNER',
    status: 'ACTIVE',
    deletedAt: null,
    teamLeadId: null,
  },
  {
    id: 'hr-inactive',
    email: 'hr-inactive@test.local',
    firstName: 'Inactive',
    lastName: 'Hr',
    role: 'HR',
    status: 'INACTIVE',
    deletedAt: null,
    teamLeadId: null,
  },
  {
    id: 'owner-deleted',
    email: 'owner-deleted@test.local',
    firstName: 'Deleted',
    lastName: 'Owner',
    role: 'OWNER',
    status: 'ACTIVE',
    deletedAt: new Date(),
    teamLeadId: null,
  },
  {
    id: 'lead-inactive',
    email: 'lead-inactive@test.local',
    firstName: 'Inactive',
    lastName: 'Lead',
    role: 'BUILDER',
    status: 'INACTIVE',
    deletedAt: null,
    teamLeadId: null,
  },
  {
    id: 'report-of-inactive',
    email: 'report2@test.local',
    firstName: 'Report',
    lastName: 'Two',
    role: 'BUILDER',
    status: 'ACTIVE',
    deletedAt: null,
    teamLeadId: 'lead-inactive',
  },
]

type Where = {
  id?: string
  status?: string
  deletedAt?: null
  role?: { in: string[] }
}

function matches(user: FakeUser, where: Where): boolean {
  if (where.id !== undefined && user.id !== where.id) return false
  if (where.status !== undefined && user.status !== where.status) return false
  if (where.deletedAt === null && user.deletedAt !== null) return false
  if (where.role !== undefined && !where.role.in.includes(user.role)) return false
  return true
}

const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
  },
}))

const dispatch = vi.hoisted(() => vi.fn())
const sendEmail = vi.hoisted(() => vi.fn())

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../../shared/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))
vi.mock('../../../shared/socket', () => ({ getIO: () => ({}) }))
vi.mock('../../notifications/notification-dispatcher', () => ({ dispatch }))
vi.mock('../../../shared/lib/email', () => ({ sendEmail }))

import {
  notifyLeaveApproved,
  notifyLeaveManagerApproved,
  notifyLeaveRejected,
  notifyLeaveRequested,
  notifyLeaveRevoked,
  resolveApprovers,
} from '../leaves.notifications'

function dto(overrides: Partial<LeaveRequestDTO> = {}): LeaveRequestDTO {
  return {
    id: 'leave-req-1',
    userId: 'report-1',
    userName: 'Report One',
    type: 'CASUAL',
    kind: 'FULL_DAY',
    half: null,
    startDate: '2026-09-01',
    endDate: '2026-09-03',
    shortStart: null,
    shortEnd: null,
    totalDays: 3,
    isUnpaid: false,
    reason: 'Family trip',
    status: 'PENDING',
    approverId: null,
    approverName: null,
    decidedAt: null,
    decisionNote: null,
    managerUserId: null,
    managerApprovedById: null,
    managerApprovedByName: null,
    managerApprovedAt: null,
    managerDecisionNote: null,
    stage: 'AWAITING_HR',
    createdAt: '2026-08-13T00:00:00.000Z',
    ...overrides,
  }
}

type DispatchInput = {
  recipientIds: string[]
  type: string
  dedup?: { entityType: string; entityId: string }
  payload: { title: string; body: string; tag: string; projectId: null }
}

const dispatchInput = (call = 0) => dispatch.mock.calls[call]![1] as DispatchInput
const emailArg = (call = 0) =>
  sendEmail.mock.calls[call]![0] as { to: string; subject: string; html: string }

beforeEach(() => {
  process.env.FRONTEND_URL = 'https://os.example.test'
  dispatch.mockReset()
  dispatch.mockResolvedValue(undefined)
  sendEmail.mockReset()
  sendEmail.mockResolvedValue(undefined)
  prismaMock.user.findUnique.mockImplementation(async ({ where }: { where: Where }) =>
    USERS.find((u) => matches(u, where)),
  )
  prismaMock.user.findFirst.mockImplementation(async ({ where }: { where: Where }) =>
    USERS.find((u) => matches(u, where)),
  )
  prismaMock.user.findMany.mockImplementation(async ({ where }: { where: Where }) =>
    USERS.filter((u) => matches(u, where)),
  )
})

describe('resolveApprovers', () => {
  it('returns only the snapshot manager when the request carries one', async () => {
    expect(
      (await resolveApprovers({ userId: 'report-1', managerUserId: 'lead-1' })).map((a) => a.id),
    ).toEqual(['lead-1'])
  })

  it('returns active HR and Owner users when the request has no manager', async () => {
    expect(
      (await resolveApprovers({ userId: 'leadless-1', managerUserId: null })).map((a) => a.id),
    ).toEqual(['hr-1', 'owner-1'])
  })

  it('excludes inactive and soft-deleted HR and Owner users', async () => {
    const ids = (await resolveApprovers({ userId: 'leadless-1', managerUserId: null })).map(
      (a) => a.id,
    )
    expect(ids).not.toContain('hr-inactive')
    expect(ids).not.toContain('owner-deleted')
  })

  it('falls back to HR and Owner when the snapshot manager is no longer active', async () => {
    const ids = (
      await resolveApprovers({ userId: 'report-1', managerUserId: 'lead-inactive' })
    ).map((a) => a.id)
    expect(ids).toEqual(['hr-1', 'owner-1'])
  })
})

describe('notifyLeaveRequested', () => {
  it('pushes to and emails the manager', async () => {
    await notifyLeaveRequested(dto({ managerUserId: 'lead-1' }))

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatchInput().recipientIds).toEqual(['lead-1'])
    expect(dispatchInput().type).toBe('LEAVE_REQUESTED')
    expect(dispatchInput().dedup).toEqual({
      entityType: 'LEAVE_REQUEST',
      entityId: 'leave-req-1',
    })
    expect(dispatchInput().payload.body).toContain('Report One')

    expect(sendEmail).toHaveBeenCalledTimes(1)
    expect(emailArg().to).toBe('lead@test.local')
    expect(emailArg().subject).toContain('Report One')
    expect(emailArg().html).toContain('https://os.example.test/attendance?tab=leaves')
    expect(emailArg().html).toContain('Family trip')
  })

  it('emails every HR and Owner when the request has no manager', async () => {
    await notifyLeaveRequested(dto())

    expect(dispatchInput().recipientIds).toEqual(['hr-1', 'owner-1'])
    expect(sendEmail.mock.calls.map((c) => (c[0] as { to: string }).to)).toEqual([
      'hr@test.local',
      'owner@test.local',
    ])
  })

  it('links Owners to the leaves admin page and everyone else to the leaves tab', async () => {
    await notifyLeaveRequested(dto())

    expect(emailArg(0).html).toContain('https://os.example.test/attendance?tab=leaves')
    expect(emailArg(1).html).toContain('https://os.example.test/leaves-admin')
  })

  it('sends nothing when no approver can be resolved', async () => {
    prismaMock.user.findMany.mockResolvedValueOnce([])
    await notifyLeaveRequested(dto())
    expect(dispatch).not.toHaveBeenCalled()
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('still pushes when email delivery throws', async () => {
    sendEmail.mockRejectedValue(new Error('smtp down'))
    await expect(notifyLeaveRequested(dto({ managerUserId: 'lead-1' }))).resolves.toBeUndefined()
    expect(dispatch).toHaveBeenCalledTimes(1)
  })

  it('still emails when push dispatch throws', async () => {
    dispatch.mockRejectedValue(new Error('socket down'))
    await expect(notifyLeaveRequested(dto({ managerUserId: 'lead-1' }))).resolves.toBeUndefined()
    expect(sendEmail).toHaveBeenCalledTimes(1)
  })

  it('emails the remaining approvers when one address fails', async () => {
    sendEmail.mockRejectedValueOnce(new Error('bad address'))
    await notifyLeaveRequested(dto())
    expect(sendEmail).toHaveBeenCalledTimes(2)
  })

  it('omits the leave type for half day requests, which have none yet', async () => {
    await notifyLeaveRequested(
      dto({ managerUserId: 'lead-1', kind: 'HALF_DAY', half: 'FIRST', type: null, totalDays: 0.5 }),
    )
    expect(emailArg().html).toContain('First half')
    expect(emailArg().html).not.toContain('>Type<')
  })
})

describe('notifyLeaveManagerApproved', () => {
  it('nudges HR for the final sign-off without the requested dedup key', async () => {
    await notifyLeaveManagerApproved(
      dto({ managerUserId: 'lead-1', managerApprovedById: 'lead-1' }),
    )

    expect(dispatchInput().recipientIds).toEqual(['hr-1', 'owner-1'])
    expect(dispatchInput().type).toBe('LEAVE_REQUESTED')
    expect(dispatchInput().dedup).toBeUndefined()
    expect(dispatchInput().payload.body).toContain('final sign-off')
    expect(emailArg(0).to).toBe('hr@test.local')
  })
})

describe('decision notifications', () => {
  it('approval targets the requester and carries no dedup key', async () => {
    await notifyLeaveApproved(dto({ status: 'APPROVED', approverName: 'Lead One' }))

    expect(dispatchInput().recipientIds).toEqual(['report-1'])
    expect(dispatchInput().type).toBe('LEAVE_APPROVED')
    expect(dispatchInput().dedup).toBeUndefined()
    expect(emailArg().to).toBe('report@test.local')
    expect(emailArg().html).toContain('Lead One')
  })

  it('rejection includes the decision note in the email', async () => {
    await notifyLeaveRejected(
      dto({ status: 'REJECTED', approverName: 'Lead One', decisionNote: 'Sprint week' }),
    )

    expect(dispatchInput().type).toBe('LEAVE_REJECTED')
    expect(emailArg().html).toContain('Sprint week')
  })

  it('revocation tells the requester the leave is pending again', async () => {
    await notifyLeaveRevoked(dto({ status: 'PENDING' }))

    expect(dispatchInput().type).toBe('LEAVE_REVOKED')
    expect(dispatchInput().payload.body).toContain('pending again')
    expect(emailArg().to).toBe('report@test.local')
  })

  it('escapes HTML in user-supplied text', async () => {
    await notifyLeaveApproved(dto({ reason: '<script>alert(1)</script>' }))
    expect(emailArg().html).not.toContain('<script>')
    expect(emailArg().html).toContain('&lt;script&gt;')
  })
})
