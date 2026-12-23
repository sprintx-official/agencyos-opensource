import type { CredentialType, Prisma, ShareLevel } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import {
  VaultAccessError,
  assertEnvironmentWritable,
  buildVisibilityClause,
  SHARE_USER_SELECT,
  type AuthCtx,
} from '../vault/vault.service'

function credentialAccessClause(ctx: AuthCtx): Prisma.ProjectCredentialWhereInput {
  if (ctx.role === 'OWNER') return {}
  return {
    OR: [
      { createdById: ctx.userId },
      { shares: { some: { userId: ctx.userId } } },
      {
        restricted: false,
        environment: buildVisibilityClause(ctx) as Prisma.VaultEnvironmentWhereInput,
      },
    ],
  }
}

const CRED_DECORATE_INCLUDE = {
  createdBy: { select: SHARE_USER_SELECT },
  project: { select: { id: true, name: true } },
  shares: {
    include: { user: { select: SHARE_USER_SELECT } },
    orderBy: { createdAt: 'asc' as const },
  },
  environment: {
    select: {
      id: true,
      createdById: true,
      shares: { select: { userId: true, level: true } },
    },
  },
} satisfies Prisma.ProjectCredentialInclude

type CredentialWithRelations = Prisma.ProjectCredentialGetPayload<{
  include: typeof CRED_DECORATE_INCLUDE
}>

function decorateCredential(cred: CredentialWithRelations, ctx: AuthCtx) {
  const canManage = ctx.role === 'OWNER' || cred.createdById === ctx.userId
  const myShare = cred.shares.find((s) => s.userId === ctx.userId)
  const env = cred.environment
  const myEnvShare = env?.shares.find((s) => s.userId === ctx.userId)
  const canEditViaEnv =
    !cred.restricted && !!env && (env.createdById === ctx.userId || myEnvShare?.level === 'EDITOR')
  const canEdit = canManage || myShare?.level === 'EDITOR' || canEditViaEnv
  return {
    ...cred,
    environment: env ? { id: env.id, createdById: env.createdById } : null,
    canEdit,
    canManage,
  }
}

export async function listCredentials(
  ctx: AuthCtx,
  filters: { accountId?: string; projectId?: string; environmentId?: string },
) {
  const where: Prisma.ProjectCredentialWhereInput = {
    deletedAt: null,
    ...credentialAccessClause(ctx),
  }
  if (filters.accountId) where.accountId = filters.accountId
  if (filters.projectId) where.projectId = filters.projectId
  if (filters.environmentId) where.environmentId = filters.environmentId

  const credentials = await prisma.projectCredential.findMany({
    where,
    include: CRED_DECORATE_INCLUDE,
    orderBy: { createdAt: 'desc' },
  })
  return credentials.map((c: CredentialWithRelations) => decorateCredential(c, ctx))
}

async function getManageableCredential(ctx: AuthCtx, id: string) {
  const cred = await prisma.projectCredential.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, createdById: true },
  })
  if (!cred) throw new VaultAccessError('NOT_FOUND', 'Credential not found', 404)
  if (ctx.role !== 'OWNER' && cred.createdById !== ctx.userId) {
    throw new VaultAccessError(
      'FORBIDDEN',
      'Only the credential creator or an OWNER can manage its sharing',
    )
  }
  return cred
}

async function assertCredentialWritable(ctx: AuthCtx, credId: string) {
  if (ctx.role === 'OWNER') return
  const cred = await prisma.projectCredential.findFirst({
    where: { id: credId, deletedAt: null },
    select: {
      createdById: true,
      restricted: true,
      shares: { where: { userId: ctx.userId }, select: { level: true } },
      environment: {
        select: {
          createdById: true,
          shares: { where: { userId: ctx.userId }, select: { level: true } },
        },
      },
    },
  })
  if (!cred) throw new VaultAccessError('NOT_FOUND', 'Credential not found', 404)
  if (cred.createdById === ctx.userId) return
  if (cred.shares[0]?.level === 'EDITOR') return
  if (!cred.restricted && cred.environment) {
    if (cred.environment.createdById === ctx.userId) return
    if (cred.environment.shares[0]?.level === 'EDITOR') return
  }
  throw new VaultAccessError('FORBIDDEN', 'You do not have edit access to this credential')
}

async function assertCredentialManageable(ctx: AuthCtx, credId: string) {
  await getManageableCredential(ctx, credId)
}

async function getCredentialOrThrow(ctx: AuthCtx, id: string) {
  const cred = await prisma.projectCredential.findFirst({
    where: { id, deletedAt: null, ...credentialAccessClause(ctx) },
    include: CRED_DECORATE_INCLUDE,
  })
  if (!cred) throw new VaultAccessError('NOT_FOUND', 'Credential not found', 404)
  return decorateCredential(cred, ctx)
}

export async function upsertCredentialShare(
  ctx: AuthCtx,
  credId: string,
  userId: string,
  level: ShareLevel,
) {
  const cred = await getManageableCredential(ctx, credId)
  if (userId === cred.createdById) {
    throw new VaultAccessError('CONFLICT', 'Creator already has access', 409)
  }
  await prisma.projectCredentialShare.upsert({
    where: { credentialId_userId: { credentialId: credId, userId } },
    create: { credentialId: credId, userId, level, createdById: ctx.userId },
    update: { level },
  })
  return getCredentialOrThrow(ctx, credId)
}

export async function removeCredentialShare(ctx: AuthCtx, credId: string, userId: string) {
  await getManageableCredential(ctx, credId)
  await prisma.projectCredentialShare.deleteMany({
    where: { credentialId: credId, userId },
  })
  return getCredentialOrThrow(ctx, credId)
}

interface CredentialInput {
  environmentId: string
  label: string
  type: CredentialType
  value: Record<string, string | null>
  source?: string
}

export async function createCredential(
  ctx: AuthCtx,
  input: CredentialInput & { restricted?: boolean },
) {
  const env = await assertEnvironmentWritable(ctx, input.environmentId)
  return prisma.projectCredential.create({
    data: {
      accountId: env.accountId,
      projectId: env.projectId ?? undefined,
      environmentId: input.environmentId,
      label: input.label,
      type: input.type,
      value: input.value,
      source: input.source || 'Manual entry',
      restricted: input.restricted ?? false,
      createdById: ctx.userId,
    },
  })
}

export async function bulkCreateCredentials(
  ctx: AuthCtx,
  environmentId: string,
  items: Omit<CredentialInput, 'environmentId'>[],
) {
  const env = await assertEnvironmentWritable(ctx, environmentId)
  return prisma.$transaction(
    items.map((item) =>
      prisma.projectCredential.create({
        data: {
          accountId: env.accountId,
          projectId: env.projectId ?? undefined,
          environmentId,
          label: item.label,
          type: item.type,
          value: item.value,
          source: item.source || 'Manual entry',
          createdById: ctx.userId,
        },
      }),
    ),
  )
}

export async function updateCredential(
  ctx: AuthCtx,
  id: string,
  input: Partial<CredentialInput> & { restricted?: boolean },
) {
  const existing = await getCredentialOrThrow(ctx, id)
  await assertCredentialWritable(ctx, id)

  const data: Prisma.ProjectCredentialUncheckedUpdateInput = {}
  if (input.environmentId !== undefined) data.environmentId = input.environmentId
  if (input.environmentId && input.environmentId !== existing.environmentId) {
    const moved = await assertEnvironmentWritable(ctx, input.environmentId)
    data.accountId = moved.accountId
    data.projectId = moved.projectId
  }
  if (input.restricted !== undefined && input.restricted !== existing.restricted) {
    await assertCredentialManageable(ctx, id)
  }
  if (input.label !== undefined) data.label = input.label
  if (input.type !== undefined) data.type = input.type
  if (input.value !== undefined) data.value = input.value
  if (input.source !== undefined) data.source = input.source
  if (input.restricted !== undefined) data.restricted = input.restricted

  return prisma.projectCredential.update({ where: { id }, data })
}

export async function deleteCredential(ctx: AuthCtx, id: string) {
  await getCredentialOrThrow(ctx, id)
  await assertCredentialWritable(ctx, id)
  await prisma.projectCredential.update({ where: { id }, data: { deletedAt: new Date() } })
}
