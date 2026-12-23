import type { Prisma, Platform } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { emptyToNull } from '../../shared/lib/utils'
import { inferDirection } from './accounts.helpers'
import {
  mapAccountTags,
  ACCOUNT_PROJECTS_INCLUDE,
  ACCOUNT_ASSIGNMENTS_INCLUDE,
} from './accounts.formatters'
import { USER_SELECT } from '../../shared/lib/prisma-selects'
import { bdWhereClause } from './accounts-list.service'

export async function quickCreateAccount(data: {
  name: string
  country?: string
  email?: string
  platform?: Platform
  source?: string
  contactName?: string
  createdById: string
}) {
  const direction = inferDirection(data.source)

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const account = await tx.account.create({
      data: {
        name: data.name,
        country: data.country || null,
        email: data.email || null,
        platforms: data.platform ? [data.platform] : [],
        source: data.source || null,
        direction,
        createdById: data.createdById,
      },
    })

    let contact = null
    const cName = data.contactName || data.name
    if (cName) {
      contact = await tx.accountContact.create({
        data: {
          accountId: account.id,
          name: cName,
          email: data.email || null,
          isPrimary: true,
        },
      })
    }

    return { account, contact }
  })
}

export async function getAccountById(id: string, userId: string, role: string) {
  return prisma.account.findFirst({
    where: { id, ...bdWhereClause(userId, role) },
    include: {
      tags: { include: { tag: true } },
      contacts: true,
      createdBy: { select: USER_SELECT },
      primaryOwner: { select: USER_SELECT },
      projects: ACCOUNT_PROJECTS_INCLUDE,
      assignments: ACCOUNT_ASSIGNMENTS_INCLUDE,
      _count: { select: { messages: true } },
    },
  })
}

export async function createAccount(
  body: Record<string, unknown>,
  tagIds: string[] | undefined,
  primaryOwnerId: string | undefined,
  createdById: string,
) {
  const cleaned = emptyToNull(body, [
    'email',
    'phone',
    'notes',
    'country',
    'source',
    'lastContactDate',
    'contactedAt',
    'salesChannelId',
    'nextStep',
    'nextStepDueAt',
    'lostReason',
    'lostNote',
  ])

  if (cleaned.lastContactDate) cleaned.lastContactDate = new Date(cleaned.lastContactDate as string)
  if (cleaned.contactedAt) cleaned.contactedAt = new Date(cleaned.contactedAt as string)
  if (cleaned.nextStepDueAt) cleaned.nextStepDueAt = new Date(cleaned.nextStepDueAt as string)

  // Default contactedAt to "now" so the dashboard never has nulls for fresh records.
  if (!cleaned.contactedAt) cleaned.contactedAt = new Date()

  // Auto-infer direction when not explicitly provided
  if (cleaned.direction == null && cleaned.source) {
    cleaned.direction = inferDirection(cleaned.source as string)
  }

  // Lost-reason fields only make sense when status is LOST
  if (cleaned.status !== 'LOST') {
    cleaned.lostReason = null
    cleaned.lostNote = null
  }

  const effectivePrimaryOwnerId = primaryOwnerId || createdById

  const account = await prisma.account.create({
    data: {
      ...cleaned,
      createdById,
      primaryOwnerId: effectivePrimaryOwnerId,
      ...(tagIds && tagIds.length > 0
        ? { tags: { create: tagIds.map((tagId: string) => ({ tagId })) } }
        : {}),
      ...(effectivePrimaryOwnerId !== createdById
        ? { assignments: { create: { userId: effectivePrimaryOwnerId } } }
        : {}),
    },
    include: { tags: { include: { tag: true } } },
  })

  const { tags, ...rest } = account
  return {
    ...rest,
    tags: mapAccountTags(tags),
  }
}

export async function updateAccount(
  id: string,
  rawBody: Record<string, unknown>,
  tagIds: string[] | undefined,
  primaryOwnerId: string | null | undefined,
) {
  const body = emptyToNull(rawBody, [
    'email',
    'phone',
    'notes',
    'country',
    'source',
    'lastContactDate',
    'contactedAt',
    'salesChannelId',
    'nextStep',
    'nextStepDueAt',
    'lostReason',
    'lostNote',
  ])

  if (body.lastContactDate) body.lastContactDate = new Date(body.lastContactDate as string)
  if (body.contactedAt) body.contactedAt = new Date(body.contactedAt as string)
  if (body.nextStepDueAt) body.nextStepDueAt = new Date(body.nextStepDueAt as string)

  // Only clear lost-reason fields when status is explicitly changed away from LOST
  if ('status' in body && body.status !== 'LOST') {
    body.lostReason = null
    body.lostNote = null
  }

  // Derive direction from a changed source only when the row has none; never overwrite a user-set value
  if (body.source && body.direction === undefined) {
    const existing = await prisma.account.findUnique({
      where: { id },
      select: { direction: true },
    })
    if (existing && existing.direction == null) {
      body.direction = inferDirection(body.source as string)
    }
  }

  const account = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (tagIds !== undefined) {
      await tx.accountTag.deleteMany({ where: { accountId: id } })
      if (tagIds.length > 0) {
        await tx.accountTag.createMany({
          data: tagIds.map((tagId: string) => ({ accountId: id, tagId })),
        })
      }
    }
    if (primaryOwnerId !== undefined) {
      body.primaryOwnerId = primaryOwnerId
      if (primaryOwnerId) {
        const existing = await tx.account.findUnique({
          where: { id },
          select: { createdById: true },
        })
        if (existing && existing.createdById !== primaryOwnerId) {
          await tx.accountAssignment.upsert({
            where: { accountId_userId: { accountId: id, userId: primaryOwnerId } },
            create: { accountId: id, userId: primaryOwnerId },
            update: {},
          })
        }
      }
    }
    return tx.account.update({
      where: { id },
      data: { ...body, lastActivityAt: new Date() },
      include: { tags: { include: { tag: true } } },
    })
  })

  const { tags, ...rest } = account
  return {
    ...rest,
    tags: mapAccountTags(tags),
  }
}

export async function deleteAccount(id: string) {
  const now = new Date()
  const ownedByAccount = { OR: [{ accountId: id }, { project: { accountId: id } }] }
  await prisma.$transaction([
    prisma.user.updateMany({
      where: { accountId: id, role: 'CLIENT', deletedAt: null },
      data: { deletedAt: now, status: 'INACTIVE' },
    }),
    prisma.task.updateMany({
      where: { ...ownedByAccount, deletedAt: null },
      data: { deletedAt: now },
    }),
    prisma.deliverable.updateMany({
      where: { project: { accountId: id }, deletedAt: null },
      data: { deletedAt: now },
    }),
    prisma.message.updateMany({
      where: { ...ownedByAccount, deletedAt: null },
      data: { deletedAt: now },
    }),
    prisma.conversation.updateMany({
      where: { ...ownedByAccount, deletedAt: null },
      data: { deletedAt: now },
    }),
    prisma.accountContact.updateMany({
      where: { accountId: id, deletedAt: null },
      data: { deletedAt: now },
    }),
    prisma.project.updateMany({
      where: { accountId: id, deletedAt: null },
      data: { deletedAt: now },
    }),
    prisma.account.update({ where: { id }, data: { deletedAt: now } }),
  ])
}

export async function listCountries(): Promise<string[]> {
  const rows = await prisma.account.findMany({
    where: { country: { not: null } },
    distinct: ['country'],
    select: { country: true },
    orderBy: { country: 'asc' },
  })
  return rows
    .map((r: { country: string | null }) => r.country)
    .filter((c: string | null): c is string => !!c)
}

export async function findAccountForUser(id: string, userId: string, role: string) {
  return prisma.account.findFirst({ where: { id, ...bdWhereClause(userId, role) } })
}
export {
  bdWhereClause,
  accountOptionsWhereClause,
  listAccountOptions,
  ACCOUNT_LIST_INCLUDE,
  serializeAccountRows,
  listAccounts,
  getAccountsStats,
} from './accounts-list.service'
export { logTouch } from './touch.service'
export { listTags, createTag } from './tags.service'
export {
  listContacts,
  createContact,
  updateContact,
  deleteContact,
  findContact,
} from './contacts.service'
export { addAssignment, removeAssignment } from './assignments.service'
export { formatAccountDetail } from './accounts.formatters'
export { listAccountProjects } from './projects.service'
export { listAccountOpportunities } from './opportunities.service'
export { setNextStep } from './next-step.service'
export { listActivity } from './activity.service'
export { searchForResolve, type ResolveAccountMatch } from './accounts-search.service'
