import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { assertCanChangeSignInDetails } from '../../shared/access/account-takeover'
import { endLiveSessions, retireSignInEmail } from '../auth/auth.sessions'
import type { UserActor } from '../users/users.service'

type EmploymentType = 'PERMANENT' | 'PROBATION' | 'INTERN'
type EmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED'

type EmployeeInput = {
  userId: string
  employeeCode: string
  cnic?: string | null
  ntn?: string | null
  joiningDate?: string | null
  department?: string | null
  designation?: string | null
  employmentType: EmploymentType
  employmentStatus: EmploymentStatus
  address?: string | null
  emergencyContactName?: string | null
  emergencyContactPhone?: string | null
  reportsToId?: string | null
}

type EmployeeUpdate = Partial<EmployeeInput> & {
  firstName?: string
  lastName?: string
  email?: string
  phone?: string | null
  reportsToId?: string | null
}

export class EmployeeServiceError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'VALIDATION' | 'CONFLICT' | 'FORBIDDEN',
    message: string,
  ) {
    super(message)
  }
}

const date = (value: string) => new Date(`${value}T00:00:00.000Z`)
const nullable = (value: string | null | undefined) => (value?.trim() ? value.trim() : null)

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  designation: true,
  avatarUrl: true,
  role: true,
  status: true,
  shift: { select: { id: true, name: true, startTime: true, endTime: true } },
}

export async function listEmployeeRecords() {
  const rows = await prisma.employeeHrProfile.findMany({
    where: { user: { deletedAt: null } },
    include: {
      user: { select: userSelect },
      reportsTo: {
        select: { id: true, userId: true, user: { select: { firstName: true, lastName: true } } },
      },
    },
    orderBy: { employeeCode: 'asc' },
  })
  return rows
}

export async function createEmployeeWithClient(
  client: typeof prisma,
  input: EmployeeInput,
  actorUserId: string,
) {
  const user = await client.user.findFirst({
    where: { id: input.userId, status: 'ACTIVE', role: { notIn: ['CLIENT'] } },
    select: { id: true },
  })
  if (!user) throw new EmployeeServiceError('NOT_FOUND', 'Active employee user not found')
  const existing = await client.employeeHrProfile.findFirst({
    where: { OR: [{ userId: input.userId }, { employeeCode: input.employeeCode }] },
  })
  if (existing) throw new EmployeeServiceError('CONFLICT', 'Employee record or code already exists')
  if (input.reportsToId) {
    await assertManagerRecordExists(client, input.reportsToId)
  }

  return client.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const employee = await tx.employeeHrProfile.create({
        data: {
          userId: input.userId,
          employeeCode: input.employeeCode,
          cnic: nullable(input.cnic),
          ntn: nullable(input.ntn),
          joiningDate: input.joiningDate ? date(input.joiningDate) : null,
          department: nullable(input.department),
          employmentType: input.employmentType,
          employmentStatus: input.employmentStatus,
          address: nullable(input.address),
          emergencyContactName: nullable(input.emergencyContactName),
          emergencyContactPhone: nullable(input.emergencyContactPhone),
          reportsToId: input.reportsToId ?? null,
          createdById: actorUserId,
        },
      })
      if (input.designation !== undefined) {
        await tx.user.update({
          where: { id: input.userId },
          data: { designation: nullable(input.designation) },
        })
      }
      await tx.activityLog.create({
        data: {
          userId: actorUserId,
          action: 'CREATED',
          entityType: 'USER',
          entityId: employee.id,
          description: `Created employee record ${employee.employeeCode}`,
        },
      })
      return employee
    },
    { maxWait: 30_000, timeout: 30_000 },
  )
}

export const createEmployeeRecord = (input: EmployeeInput, actorUserId: string) =>
  createEmployeeWithClient(prisma, input, actorUserId)

async function assertManagerRecordExists(
  client: Prisma.TransactionClient | typeof prisma,
  reportsToId: string,
): Promise<void> {
  const target = await client.employeeHrProfile.findUnique({
    where: { id: reportsToId },
    select: { id: true },
  })
  if (!target) {
    throw new EmployeeServiceError('VALIDATION', 'Selected manager has no employee record')
  }
}

async function assertReportsToIsValid(
  tx: Prisma.TransactionClient,
  employeeId: string,
  reportsToId: string,
): Promise<void> {
  await assertManagerRecordExists(tx, reportsToId)
  const seen = new Set<string>([employeeId])
  let cursor: string | null = reportsToId
  while (cursor) {
    if (seen.has(cursor)) {
      throw new EmployeeServiceError('VALIDATION', 'That reporting line would create a cycle')
    }
    seen.add(cursor)
    const next: { reportsToId: string | null } | null = await tx.employeeHrProfile.findUnique({
      where: { id: cursor },
      select: { reportsToId: true },
    })
    cursor = next?.reportsToId ?? null
  }
}

export async function updateEmployeeWithClient(
  client: typeof prisma,
  currentUserId: string,
  input: EmployeeUpdate,
  actor: UserActor,
) {
  const userFields = ['firstName', 'lastName', 'email', 'phone', 'designation'] as const
  const userData = Object.fromEntries(
    userFields.filter((field) => input[field] !== undefined).map((field) => [field, input[field]]),
  )
  const hrData: Record<string, unknown> = {}
  for (const field of ['employeeCode', 'employmentType', 'employmentStatus'] as const) {
    if (input[field] !== undefined) hrData[field] = input[field]
  }
  for (const field of [
    'cnic',
    'ntn',
    'department',
    'address',
    'emergencyContactName',
    'emergencyContactPhone',
  ] as const) {
    if (input[field] !== undefined) hrData[field] = nullable(input[field])
  }
  if (input.joiningDate !== undefined) {
    hrData.joiningDate = input.joiningDate ? date(input.joiningDate) : null
  }
  let retiredUserId: string | null = null
  const result = await client.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const employee = await tx.employeeHrProfile.findUnique({ where: { userId: currentUserId } })
      if (!employee) throw new EmployeeServiceError('NOT_FOUND', 'Employee record not found')
      if (input.reportsToId !== undefined) {
        if (input.reportsToId === employee.id) {
          throw new EmployeeServiceError('VALIDATION', 'An employee cannot report to themselves')
        }
        if (input.reportsToId !== null) {
          await assertReportsToIsValid(tx, employee.id, input.reportsToId)
        }
        hrData.reportsToId = input.reportsToId
      }
      const destinationUserId = input.userId ?? currentUserId
      const isRelink = destinationUserId !== currentUserId
      if (isRelink) {
        const destination = await tx.user.findFirst({
          where: {
            id: destinationUserId,
            status: 'ACTIVE',
            role: { notIn: ['CLIENT'] },
          },
          select: { id: true },
        })
        if (!destination) {
          throw new EmployeeServiceError('NOT_FOUND', 'Active employee user not found')
        }
        const linked = await tx.employeeHrProfile.findFirst({
          where: { userId: destinationUserId },
          select: { id: true },
        })
        if (linked) {
          throw new EmployeeServiceError('CONFLICT', 'Selected user already has an employee record')
        }
        hrData.userId = destinationUserId
      }
      if (input.email !== undefined) {
        const target = await tx.user.findUnique({
          where: { id: destinationUserId },
          select: { email: true, role: true },
        })
        if (!target) throw new EmployeeServiceError('NOT_FOUND', 'Employee user not found')
        if (target.email !== input.email) {
          assertCanChangeSignInDetails(actor.role, target.role)
          await retireSignInEmail(tx, {
            userId: destinationUserId,
            oldEmail: target.email,
            newEmail: input.email,
            isSelf: destinationUserId === actor.userId,
            currentRefreshToken: actor.refreshToken,
          })
          retiredUserId = destinationUserId
        }
      }
      if (Object.keys(userData).length)
        await tx.user.update({ where: { id: destinationUserId }, data: userData })
      const updated = await tx.employeeHrProfile.update({
        where: { userId: currentUserId },
        data: hrData,
      })
      await tx.activityLog.create({
        data: {
          userId: actor.userId,
          action: 'UPDATED',
          entityType: 'USER',
          entityId: updated.id,
          description: isRelink
            ? `Relinked employee record ${updated.employeeCode} from ${currentUserId} to ${destinationUserId}`
            : `Updated employee record ${updated.employeeCode}`,
        },
      })
      return updated
    },
    { maxWait: 30_000, timeout: 30_000 },
  )
  if (retiredUserId) await endLiveSessions(retiredUserId, retiredUserId === actor.userId)
  return result
}

export const updateEmployeeRecord = (userId: string, input: EmployeeUpdate, actor: UserActor) =>
  updateEmployeeWithClient(prisma, userId, input, actor)

export async function deleteEmployeeWithClient(
  client: typeof prisma,
  userId: string,
  actorUserId: string,
) {
  return client.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const employee = await tx.employeeHrProfile.findUnique({ where: { userId } })
      if (!employee) throw new EmployeeServiceError('NOT_FOUND', 'Employee record not found')
      const deleted = await tx.employeeHrProfile.delete({ where: { userId } })
      await tx.activityLog.create({
        data: {
          userId: actorUserId,
          action: 'DELETED',
          entityType: 'USER',
          entityId: employee.id,
          description: `Deleted employee record ${employee.employeeCode} linked to ${employee.userId}`,
        },
      })
      return deleted
    },
    { maxWait: 30_000, timeout: 30_000 },
  )
}

export const deleteEmployeeRecord = (userId: string, actorUserId: string) =>
  deleteEmployeeWithClient(prisma, userId, actorUserId)
