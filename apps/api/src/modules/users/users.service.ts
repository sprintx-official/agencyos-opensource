import bcrypt from 'bcrypt'
import type { Prisma, UserRole, UserStatus } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { signUserAvatar, signUserAvatars } from '../../shared/lib/avatar'
import { HttpError, badRequest, forbidden, notFound } from '../../shared/lib/http-error'
import { endLiveSessions, retireSignInEmail } from '../auth/auth.sessions'
import { revokeOAuthTokensForUser } from '../mcp-oauth/oauth.service'
import {
  assertCanChangeSignInDetails,
  mayTakeOver,
  OWNER_ONLY_LOGIN_MESSAGE,
} from '../../shared/access/account-takeover'
import { applyAccessChange } from '../../shared/access/apply-access-change'
import {
  BUILT_IN_ROLE_NAMES,
  recordAccessEvent,
  withOwnerRemaining,
} from '../access-roles/access-roles.service'

export interface UserActor {
  userId: string
  role: string
  refreshToken?: string
}

const userStatusSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  role: true,
  status: true,
} as const

const userSelect = {
  attendanceTracked: true,
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  designation: true,
  avatarUrl: true,
  role: true,
  accessRole: { select: { id: true, name: true, modules: true } },
  status: true,
  timezone: true,
  createdAt: true,
  shift: { select: { id: true, name: true, startTime: true, endTime: true } },
} as const

async function requireUser(id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) throw notFound('User not found')
  return user
}

export async function listUsers(
  actor: UserActor,
  filter: { role?: string | string[]; status?: string },
) {
  const roles = (
    Array.isArray(filter.role) ? filter.role : filter.role ? [filter.role] : []
  ) as UserRole[]
  const where: Prisma.UserWhereInput = {}
  if (roles.length === 1) where.role = roles[0]
  else if (roles.length > 1) where.role = { in: roles }
  if (filter.status) where.status = filter.status as UserStatus

  const canViewSensitive = actor.role === 'OWNER' || actor.role === 'HR'
  const { email: _email, phone: _phone, ...restSelect } = userSelect
  const select = canViewSensitive
    ? { ...userSelect, accountId: true, clientAccount: { select: { id: true, name: true } } }
    : restSelect

  const users = await prisma.user.findMany({ where, select, orderBy: { createdAt: 'desc' } })
  return signUserAvatars(users)
}

export async function getUser(actor: UserActor, id: string) {
  if ((actor.role === 'BUILDER' || actor.role === 'CLIENT') && actor.userId !== id) {
    throw forbidden('Insufficient permissions')
  }
  const user = await prisma.user.findUnique({ where: { id }, select: userSelect })
  if (!user) throw notFound('User not found')
  return signUserAvatar(user)
}

export async function updateUser(
  actor: UserActor,
  id: string,
  body: { email?: string; firstName?: string; lastName?: string; phone?: string | null },
) {
  if (actor.role !== 'OWNER' && actor.userId !== id) throw forbidden('Insufficient permissions')

  const data: Prisma.UserUpdateInput = {}
  if (body.email !== undefined) {
    if (actor.role !== 'OWNER') throw forbidden('Only owners can change email')
    const existing = await prisma.user.findFirst({ where: { email: body.email, id: { not: id } } })
    if (existing) throw new HttpError(409, 'CONFLICT', 'Email already in use')
    data.email = body.email
  }
  if (body.firstName !== undefined) data.firstName = body.firstName
  if (body.lastName !== undefined) data.lastName = body.lastName
  if (body.phone !== undefined) data.phone = body.phone

  const current = body.email === undefined ? null : await requireUser(id)
  if (!current || current.email === body.email) {
    const user = await prisma.user.update({ where: { id }, data, select: userSelect })
    return signUserAvatar(user)
  }

  assertCanChangeSignInDetails(actor.role, current.role)
  const isSelf = actor.userId === id
  const user = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await retireSignInEmail(tx, {
      userId: id,
      oldEmail: current.email,
      newEmail: body.email!,
      isSelf,
      currentRefreshToken: actor.refreshToken,
    })
    return tx.user.update({ where: { id }, data, select: userSelect })
  })
  await endLiveSessions(id, isSelf)
  return signUserAvatar(user)
}

export async function updateUserStatus(actor: UserActor, id: string, status: UserStatus) {
  if (actor.userId === id && status === 'INACTIVE') {
    throw badRequest('SELF_DEACTIVATE', 'You cannot deactivate your own account')
  }
  const existing = await requireUser(id)
  assertCanChangeSignInDetails(actor.role, existing.role)

  const write = { where: { id }, data: { status }, select: userStatusSelect }
  if (existing.role === 'OWNER' && status === 'INACTIVE') {
    await withOwnerRemaining(id, (tx) => tx.user.update(write))
  }
  const user = await prisma.user.update(write)
  if (status === 'INACTIVE') {
    await revokeOAuthTokensForUser(id)
    const { getIO } = await import('../../shared/socket')
    getIO().in(`user:${id}`).disconnectSockets(true)
  }
  return user
}

export async function updateUserRole(actor: UserActor, id: string, role: UserRole) {
  if (id === actor.userId) throw badRequest('VALIDATION_ERROR', 'You cannot change your own role')
  const existing = await requireUser(id)
  assertCanChangeSignInDetails(actor.role, existing.role)
  // Picking a built-in role also removes any custom one.
  const data = { role, accessRoleId: null }
  if (existing.role === 'OWNER' && role !== 'OWNER') {
    await withOwnerRemaining(id, (tx) => tx.user.update({ where: { id }, data }))
  } else {
    await prisma.user.update({ where: { id }, data })
  }
  await recordAccessEvent({
    action: 'ASSIGNED',
    actorId: actor.userId,
    targetUserId: id,
    summary: `Gave ${existing.firstName} ${existing.lastName} the role "${BUILT_IN_ROLE_NAMES[role]}"`,
  })
  await applyAccessChange([id])
  return prisma.user.findUniqueOrThrow({ where: { id }, select: userStatusSelect })
}

export async function updateUserDesignation(id: string, designation: string | null) {
  await requireUser(id)
  const normalized = designation && designation.trim().length > 0 ? designation.trim() : null
  const user = await prisma.user.update({
    where: { id },
    data: { designation: normalized },
    select: userSelect,
  })
  return signUserAvatar(user)
}

export async function setUserPassword(actor: UserActor, id: string, password: string) {
  if (actor.userId === id) {
    throw badRequest('SELF_PASSWORD', 'Use Settings to change your own password')
  }
  const existing = await requireUser(id)
  assertCanChangeSignInDetails(actor.role, existing.role)
  if (!mayTakeOver(actor, existing)) throw forbidden(OWNER_ONLY_LOGIN_MESSAGE)
  const passwordHash = await bcrypt.hash(password, 12)
  await prisma.user.update({ where: { id }, data: { passwordHash } })
}

export async function listDesignations(): Promise<string[]> {
  const rows = await prisma.user.findMany({
    where: { designation: { not: null }, deletedAt: null },
    select: { designation: true },
    distinct: ['designation'],
    orderBy: { designation: 'asc' },
  })
  return rows
    .map((r: { designation: string | null }) => r.designation)
    .filter((d: string | null): d is string => !!d && d.trim().length > 0)
}

async function assertShiftExists(shiftId: string) {
  const exists = await prisma.shift.findUnique({ where: { id: shiftId }, select: { id: true } })
  if (!exists) throw notFound('shift not found')
}

const CLIENT_SHIFT_MESSAGE = 'Clients cannot be assigned shifts'

export async function assignUserShift(userId: string, shiftId: string | null) {
  if (shiftId !== null) {
    await assertShiftExists(shiftId)
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } })
    if (user?.role === 'CLIENT') throw badRequest('VALIDATION_ERROR', CLIENT_SHIFT_MESSAGE)
  }
  return prisma.user.update({
    where: { id: userId },
    data: { shiftId },
    select: { ...userSelect, shiftId: true },
  })
}

export async function bulkAssignUserShift(userIds: string[], shiftId: string | null) {
  if (shiftId !== null) {
    await assertShiftExists(shiftId)
    const client = await prisma.user.findFirst({
      where: { id: { in: userIds }, role: 'CLIENT' },
      select: { id: true },
    })
    if (client) throw badRequest('VALIDATION_ERROR', CLIENT_SHIFT_MESSAGE)
  }
  const result = await prisma.user.updateMany({
    where: { id: { in: userIds } },
    data: { shiftId },
  })
  return result.count
}

export async function toggleHideFinance(userId: string, password: string, hideFinance: boolean) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  })
  if (!user) throw notFound('User not found')
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'INVALID_PASSWORD', 'Incorrect password')
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { hideFinance },
    select: { hideFinance: true },
  })
  return { hideFinance: updated.hideFinance as boolean }
}
