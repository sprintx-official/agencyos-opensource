import type { EnvKind, ShareLevel, Prisma } from '@prisma/client'
import { isBdEquivalent } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'

export const SHARE_USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
} as const

export class VaultAccessError extends Error {
  status: number
  code: string
  constructor(code: string, message: string, status = 403) {
    super(message)
    this.code = code
    this.status = status
  }
}

export type AuthCtx = { userId: string; role: string; clientProjectIds?: readonly string[] }

export function buildVisibilityClause(ctx: AuthCtx): Prisma.VaultEnvironmentWhereInput {
  if (ctx.role === 'OWNER') return {}
  if (ctx.role === 'BD_MANAGER') {
    return {
      OR: [
        { createdById: ctx.userId },
        { shares: { some: { userId: ctx.userId } } },
        { shareWithAllMembers: true, account: { deletedAt: null } },
      ],
    }
  }
  if (ctx.role === 'CLIENT') {
    return { projectId: { in: [...(ctx.clientProjectIds ?? [])] } }
  }
  return {
    OR: [
      { createdById: ctx.userId },
      { shares: { some: { userId: ctx.userId } } },
      {
        AND: [
          { shareWithAllMembers: true },
          {
            OR: [
              { project: { members: { some: { userId: ctx.userId } } } },
              {
                AND: [
                  { projectId: null },
                  {
                    account: {
                      OR: [
                        { createdById: ctx.userId },
                        { assignments: { some: { userId: ctx.userId } } },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  }
}

async function assertScopeWritable(
  ctx: AuthCtx,
  accountId: string,
  projectId: string | null,
): Promise<void> {
  if (ctx.role === 'OWNER') return
  if (ctx.role === 'BD_MANAGER') {
    if (projectId) {
      const project = await prisma.project.findFirst({
        where: { id: projectId, accountId, deletedAt: null },
        select: { id: true },
      })
      if (!project)
        throw new VaultAccessError('FORBIDDEN', 'Project does not belong to this account')
    } else {
      const account = await prisma.account.findFirst({
        where: { id: accountId, deletedAt: null },
        select: { id: true },
      })
      if (!account) throw new VaultAccessError('FORBIDDEN', 'No access to this account')
    }
    return
  }
  if (ctx.role === 'CLIENT') {
    if (!projectId || !(ctx.clientProjectIds ?? []).includes(projectId)) {
      throw new VaultAccessError('FORBIDDEN', 'No access to this project')
    }
    return
  }
  if (projectId) {
    const member = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: ctx.userId } },
      select: { project: { select: { accountId: true } } },
    })
    const project =
      member?.project ??
      (await prisma.project.findFirst({
        where: { id: projectId, createdById: ctx.userId },
        select: { accountId: true },
      }))
    if (!project) throw new VaultAccessError('FORBIDDEN', 'No access to this project')
    if (project.accountId !== accountId) {
      throw new VaultAccessError('FORBIDDEN', 'Project does not belong to this account')
    }
    return
  }
  if (isBdEquivalent(ctx.role)) {
    const acct = await prisma.account.findFirst({
      where: {
        id: accountId,
        OR: [{ createdById: ctx.userId }, { assignments: { some: { userId: ctx.userId } } }],
      },
      select: { id: true },
    })
    if (!acct) throw new VaultAccessError('FORBIDDEN', 'No access to this account')
    return
  }
  throw new VaultAccessError('FORBIDDEN', 'Builders must specify a project')
}

export async function listEnvironments(
  ctx: AuthCtx,
  filters: { accountId?: string; projectId?: string | null },
) {
  const where: Prisma.VaultEnvironmentWhereInput = {
    deletedAt: null,
    ...buildVisibilityClause(ctx),
  }
  if (filters.accountId) where.accountId = filters.accountId
  if (filters.projectId === null) where.projectId = null
  else if (filters.projectId) where.projectId = filters.projectId

  const envs = await prisma.vaultEnvironment.findMany({
    where,
    include: {
      createdBy: { select: SHARE_USER_SELECT },
      shares: {
        include: { user: { select: SHARE_USER_SELECT } },
        orderBy: { createdAt: 'asc' },
      },
      _count: { select: { credentials: { where: { deletedAt: null } } } },
    },
    orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }],
  })

  return envs.map((e: EnvWithRelations) => decorateEnvironment(e, ctx))
}

export async function getEnvironmentOrThrow(ctx: AuthCtx, id: string) {
  const env = await prisma.vaultEnvironment.findFirst({
    where: { id, deletedAt: null, ...buildVisibilityClause(ctx) },
    include: {
      createdBy: { select: SHARE_USER_SELECT },
      shares: {
        include: { user: { select: SHARE_USER_SELECT } },
        orderBy: { createdAt: 'asc' },
      },
      _count: { select: { credentials: { where: { deletedAt: null } } } },
    },
  })
  if (!env) throw new VaultAccessError('NOT_FOUND', 'Environment not found', 404)
  return decorateEnvironment(env, ctx)
}

type EnvWithRelations = Prisma.VaultEnvironmentGetPayload<{
  include: {
    createdBy: { select: typeof SHARE_USER_SELECT }
    shares: { include: { user: { select: typeof SHARE_USER_SELECT } } }
    _count: { select: { credentials: { where: { deletedAt: null } } } }
  }
}>

function decorateEnvironment(env: EnvWithRelations, ctx: AuthCtx) {
  const isOwnerRole = ctx.role === 'OWNER'
  const isCreator = env.createdById === ctx.userId
  const explicitShare = env.shares.find((s) => s.userId === ctx.userId)
  const canEdit = isOwnerRole || isCreator || explicitShare?.level === 'EDITOR'
  const canManage = isOwnerRole || isCreator
  return {
    ...env,
    credentialCount: env._count.credentials,
    canEdit,
    canManage,
  }
}

export async function createEnvironment(
  ctx: AuthCtx,
  input: {
    accountId: string
    projectId?: string | null
    name: string
    kind?: EnvKind
    description?: string
    shareWithAllMembers?: boolean
  },
) {
  const projectId = input.projectId || null
  await assertScopeWritable(ctx, input.accountId, projectId)
  const created = await prisma.vaultEnvironment.create({
    data: {
      accountId: input.accountId,
      projectId,
      name: input.name,
      kind: input.kind ?? 'OTHER',
      description: input.description,
      shareWithAllMembers: input.shareWithAllMembers ?? false,
      createdById: ctx.userId,
    },
  })
  return getEnvironmentOrThrow(ctx, created.id)
}

async function getManageableEnv(ctx: AuthCtx, id: string) {
  const env = await prisma.vaultEnvironment.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, accountId: true, projectId: true, createdById: true },
  })
  if (!env) throw new VaultAccessError('NOT_FOUND', 'Environment not found', 404)
  if (ctx.role === 'CLIENT') {
    if (!env.projectId || !(ctx.clientProjectIds ?? []).includes(env.projectId)) {
      throw new VaultAccessError('NOT_FOUND', 'Environment not found', 404)
    }
    if (env.createdById !== ctx.userId) {
      throw new VaultAccessError(
        'FORBIDDEN',
        'Only the env creator or an OWNER can manage this env',
      )
    }
    return env
  }
  if (ctx.role !== 'OWNER' && env.createdById !== ctx.userId) {
    throw new VaultAccessError('FORBIDDEN', 'Only the env creator or an OWNER can manage this env')
  }
  return env
}

export async function updateEnvironment(
  ctx: AuthCtx,
  id: string,
  patch: {
    name?: string
    kind?: EnvKind
    description?: string | null
    shareWithAllMembers?: boolean
  },
) {
  await getManageableEnv(ctx, id)
  const data: Prisma.VaultEnvironmentUpdateInput = {}
  if (patch.name !== undefined) data.name = patch.name
  if (patch.kind !== undefined) data.kind = patch.kind
  if (patch.description !== undefined) data.description = patch.description ?? null
  if (patch.shareWithAllMembers !== undefined) data.shareWithAllMembers = patch.shareWithAllMembers
  await prisma.vaultEnvironment.update({ where: { id }, data })
  return getEnvironmentOrThrow(ctx, id)
}

export async function softDeleteEnvironment(ctx: AuthCtx, id: string) {
  await getManageableEnv(ctx, id)
  const now = new Date()
  await prisma.$transaction([
    prisma.projectCredential.updateMany({
      where: { environmentId: id, deletedAt: null },
      data: { deletedAt: now },
    }),
    prisma.vaultEnvironment.update({ where: { id }, data: { deletedAt: now } }),
  ])
}

export async function upsertShare(ctx: AuthCtx, envId: string, userId: string, level: ShareLevel) {
  const env = await getManageableEnv(ctx, envId)
  if (userId === env.createdById) {
    throw new VaultAccessError('CONFLICT', 'Creator already has access', 409)
  }
  await prisma.vaultEnvironmentShare.upsert({
    where: { environmentId_userId: { environmentId: envId, userId } },
    create: { environmentId: envId, userId, level, createdById: ctx.userId },
    update: { level },
  })
  return getEnvironmentOrThrow(ctx, envId)
}

export async function removeShare(ctx: AuthCtx, envId: string, userId: string) {
  await getManageableEnv(ctx, envId)
  await prisma.vaultEnvironmentShare.deleteMany({
    where: { environmentId: envId, userId },
  })
  return getEnvironmentOrThrow(ctx, envId)
}

export async function assertEnvironmentWritable(ctx: AuthCtx, envId: string) {
  const env = await prisma.vaultEnvironment.findFirst({
    where: { id: envId, deletedAt: null },
    select: {
      accountId: true,
      projectId: true,
      createdById: true,
      shares: { where: { userId: ctx.userId }, select: { level: true } },
    },
  })
  if (!env) throw new VaultAccessError('NOT_FOUND', 'Environment not found', 404)
  if (ctx.role === 'CLIENT') {
    if (!env.projectId || !(ctx.clientProjectIds ?? []).includes(env.projectId)) {
      throw new VaultAccessError('NOT_FOUND', 'Environment not found', 404)
    }
    return { accountId: env.accountId, projectId: env.projectId }
  }
  const writable =
    ctx.role === 'OWNER' || env.createdById === ctx.userId || env.shares[0]?.level === 'EDITOR'
  if (!writable) {
    throw new VaultAccessError('FORBIDDEN', 'You do not have edit access to this environment')
  }
  return { accountId: env.accountId, projectId: env.projectId }
}
