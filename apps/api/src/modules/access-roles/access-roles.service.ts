import type { Prisma, UserRole } from '@prisma/client'
import type {
  AccessRole,
  AccessRoleAction,
  AccessRoleEvent,
  ModuleAccess,
  TeamRole,
} from '@agencyos/types'
import { CUSTOM_ROLE_BASE, MODULES, MODULE_KEYS } from '@agencyos/types'
import type { AccessRoleInput, DeleteAccessRoleInput } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { badRequest, HttpError, notFound } from '../../shared/lib/http-error'
import { toModuleAccess } from '../../shared/access/access-state'
import { applyAccessChange } from '../../shared/access/apply-access-change'

export const BUILT_IN_ROLE_NAMES: Record<UserRole, string> = {
  OWNER: 'Owner',
  BD: 'Business Development',
  BD_MANAGER: 'BD Manager',
  BD_INTERN: 'BD Intern',
  BUILDER: 'Builder',
  TEAM_LEAD: 'Team Lead',
  HR: 'HR',
  CLIENT: 'Client',
}

const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

const RESERVED_NAMES = new Set(
  Object.entries(BUILT_IN_ROLE_NAMES).flatMap(([key, label]) => [nameKey(key), nameKey(label)]),
)

const describeModules = (modules: ModuleAccess) =>
  MODULE_KEYS.filter((key) => modules[key])
    .map((key) => `${MODULES[key].label} (${modules[key] === 'MANAGE' ? 'manage' : 'view'})`)
    .join(', ')

interface EventInput {
  action: AccessRoleAction
  actorId: string
  summary: string
  targetUserId?: string
  accessRoleId?: string
}

export const recordAccessEvent = (event: EventInput, client: Prisma.TransactionClient = prisma) =>
  client.accessRoleEvent.create({ data: event })

const roleInclude = {
  users: {
    select: { id: true, firstName: true, lastName: true, email: true },
    orderBy: { firstName: 'asc' },
  },
  _count: { select: { invites: { where: { status: 'PENDING' } } } },
} satisfies Prisma.AccessRoleInclude

type RoleRow = Prisma.AccessRoleGetPayload<{ include: typeof roleInclude }>

const toDto = (row: RoleRow): AccessRole => ({
  id: row.id,
  name: row.name,
  modules: toModuleAccess(row.modules),
  members: row.users,
  pendingInvites: row._count.invites,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
})

export async function listAccessRoles(): Promise<AccessRole[]> {
  const rows = await prisma.accessRole.findMany({ include: roleInclude, orderBy: { name: 'asc' } })
  return rows.map(toDto)
}

export async function requireAccessRole(id: string) {
  const role = await prisma.accessRole.findUnique({ where: { id }, include: roleInclude })
  if (!role) throw notFound('Role not found')
  return role
}

async function assertNameFree(name: string, exceptId?: string) {
  const key = nameKey(name)
  const taken =
    RESERVED_NAMES.has(key) ||
    (await prisma.accessRole.findFirst({
      where: { nameKey: key, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    }))
  if (taken) throw new HttpError(409, 'NAME_TAKEN', 'A role with this name already exists')
}

export async function createAccessRole(actorId: string, input: AccessRoleInput) {
  await assertNameFree(input.name)
  const role = await prisma.accessRole.create({
    data: { name: input.name, nameKey: nameKey(input.name), modules: input.modules },
    include: roleInclude,
  })
  await recordAccessEvent({
    action: 'CREATED',
    actorId,
    accessRoleId: role.id,
    summary: `Created role "${role.name}": ${describeModules(input.modules)}`,
  })
  return toDto(role)
}

export async function updateAccessRole(actorId: string, id: string, input: AccessRoleInput) {
  const before = await requireAccessRole(id)
  await assertNameFree(input.name, id)
  const role = await prisma.accessRole.update({
    where: { id },
    data: { name: input.name, nameKey: nameKey(input.name), modules: input.modules },
    include: roleInclude,
  })
  const renamed = before.name === role.name ? '' : ` (renamed from "${before.name}")`
  await recordAccessEvent({
    action: 'UPDATED',
    actorId,
    accessRoleId: id,
    summary: `Updated role "${role.name}"${renamed}: ${describeModules(input.modules)}`,
  })
  await applyAccessChange(role.users.map((user: { id: string }) => user.id))
  return toDto(role)
}

export async function deleteAccessRole(
  actorId: string,
  id: string,
  { moveTo }: DeleteAccessRoleInput,
) {
  const role = await requireAccessRole(id)
  const inUse = role.users.length > 0 || role._count.invites > 0
  if (inUse && !moveTo) {
    throw new HttpError(409, 'ROLE_IN_USE', 'Choose the role to move these people to')
  }
  if (moveTo === id) throw badRequest('VALIDATION_ERROR', 'Choose a different role')

  const builtIn = moveTo && moveTo in BUILT_IN_ROLE_NAMES ? (moveTo as TeamRole) : null
  const target = moveTo && !builtIn ? await requireAccessRole(moveTo) : null
  const move = {
    role: builtIn ?? CUSTOM_ROLE_BASE,
    accessRoleId: target?.id ?? null,
  }
  const targetName = target?.name ?? (builtIn ? BUILT_IN_ROLE_NAMES[builtIn] : '')

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.user.updateMany({ where: { accessRoleId: id }, data: move })
    await tx.userInvite.updateMany({ where: { accessRoleId: id, status: 'PENDING' }, data: move })
    await tx.userInvite.updateMany({
      where: { accessRoleId: id },
      data: { accessRoleId: null },
    })
    await tx.accessRole.delete({ where: { id } })
    const moved = role.users.length ? `; moved ${role.users.length} to ${targetName}` : ''
    await recordAccessEvent(
      {
        action: 'DELETED',
        actorId,
        accessRoleId: id,
        summary: `Deleted role "${role.name}"${moved}`,
      },
      tx,
    )
  })
  await applyAccessChange(role.users.map((user: { id: string }) => user.id))
}

export async function assignAccessRole(actorId: string, userId: string, accessRoleId: string) {
  if (actorId === userId) throw badRequest('VALIDATION_ERROR', 'You cannot change your own role')
  const [user, role] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    requireAccessRole(accessRoleId),
  ])
  if (!user) throw notFound('User not found')
  if (user.role === 'CLIENT') {
    throw badRequest('VALIDATION_ERROR', 'Client accounts stay in the client portal')
  }
  await changeStoredRole(userId, user.role, {
    role: CUSTOM_ROLE_BASE,
    accessRoleId,
  })
  await recordAccessEvent({
    action: 'ASSIGNED',
    actorId,
    targetUserId: userId,
    accessRoleId,
    summary: `Gave ${user.firstName} ${user.lastName} the role "${role.name}"`,
  })
  await applyAccessChange([userId])
}

/** Refuses a change that would leave the company without an active owner. */
export async function withOwnerRemaining(
  userId: string,
  change: (tx: Prisma.TransactionClient) => Promise<unknown>,
) {
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    // Serialises owner changes, so two owners cannot demote each other at the same moment.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(727001)`
    const others = await tx.user.count({
      where: { role: 'OWNER', status: 'ACTIVE', deletedAt: null, id: { not: userId } },
    })
    if (others === 0) throw badRequest('LAST_OWNER', 'The last owner cannot be removed')
    await change(tx)
  })
}

async function changeStoredRole(
  userId: string,
  current: UserRole,
  data: { role: UserRole; accessRoleId: string | null },
) {
  const write = (client: Prisma.TransactionClient) =>
    client.user.update({ where: { id: userId }, data })
  if (current === 'OWNER') await withOwnerRemaining(userId, write)
  else await write(prisma)
}

export async function listAccessEvents(): Promise<AccessRoleEvent[]> {
  const events = await prisma.accessRoleEvent.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  type EventRow = Prisma.AccessRoleEventGetPayload<object>
  const actors = await prisma.user.findMany({
    where: { id: { in: [...new Set(events.map((event: EventRow) => event.actorId))] } },
    select: { id: true, firstName: true, lastName: true },
  })
  const names = new Map<string, string>(
    actors.map((a: { id: string; firstName: string; lastName: string }) => [
      a.id,
      `${a.firstName} ${a.lastName}`,
    ]),
  )
  return events.map((event: EventRow) => ({
    id: event.id,
    action: event.action as AccessRoleAction,
    summary: event.summary,
    actorName: names.get(event.actorId) ?? 'Removed account',
    createdAt: event.createdAt.toISOString(),
  }))
}
