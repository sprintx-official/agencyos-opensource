import { Prisma } from '@prisma/client'
import { prisma, prismaHard } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { bumpUpdatedSeqWhere } from '../chat-sync/seq'
import type { TrashEntityType } from './trash.schema'

const ENTITY_CONFIG = {
  account: {
    model: 'account' as const,
    nameField: 'name',
    countRelations: {
      projects: true,
      conversations: true,
      messages: true,
      contacts: true,
    },
  },
  project: {
    model: 'project' as const,
    nameField: 'name',
    countRelations: {
      deliverables: true,
      messages: true,
      members: true,
    },
  },
  deliverable: { model: 'deliverable' as const, nameField: 'name', countRelations: null },
  task: { model: 'task' as const, nameField: 'title', countRelations: null },
  doc: { model: 'doc' as const, nameField: 'title', countRelations: null },
  meeting: { model: 'meeting' as const, nameField: 'title', countRelations: null },
  conversation: {
    model: 'conversation' as const,
    nameField: 'title',
    countRelations: { messages: true },
  },
}

const FALLBACK_NAME: Partial<Record<TrashEntityType, string>> = {
  conversation: '(untitled conversation)',
}

export async function listTrash() {
  const results: Record<string, unknown[]> = {}

  for (const [type, config] of Object.entries(ENTITY_CONFIG)) {
    try {
      const model = prisma[config.model] as any
      const includeCount = config.countRelations
        ? { _count: { select: config.countRelations } }
        : {}
      const items = await model.findMany({
        where: { deletedAt: { not: null } },
        select: { id: true, [config.nameField]: true, deletedAt: true, ...includeCount },
        orderBy: { deletedAt: 'desc' },
      })

      results[type] = items.map((item: any) => ({
        id: item.id,
        name: item[config.nameField] ?? FALLBACK_NAME[type as TrashEntityType] ?? null,
        deletedAt: item.deletedAt,
        childCounts: item._count ?? null,
      }))
    } catch (err) {
      logger.error({ err, entityType: type }, 'Failed to list trash for entity type')
      results[type] = []
    }
  }

  return results
}

export async function getChildren(entityType: TrashEntityType, id: string) {
  if (entityType === 'account') {
    const [projects, conversations, messages, contacts] = await Promise.all([
      prismaHard.project.findMany({
        where: { accountId: id },
        select: { id: true, name: true, status: true, deletedAt: true },
      }),
      prismaHard.conversation.findMany({
        where: { accountId: id },
        select: { id: true, title: true, platform: true, deletedAt: true },
      }),
      prisma.message.findMany({
        where: { accountId: id },
        select: { id: true, content: true, sentAt: true, platform: true },
        orderBy: { sentAt: 'desc' },
        take: 50,
      }),
      prisma.accountContact.findMany({
        where: { accountId: id },
        select: { id: true, name: true, email: true },
      }),
    ])
    return { projects, conversations, messages, contacts }
  }

  if (entityType === 'project') {
    const [deliverables, members, messages] = await Promise.all([
      prismaHard.deliverable.findMany({
        where: { projectId: id },
        select: { id: true, name: true, status: true, deletedAt: true },
      }),
      prisma.projectMember.findMany({
        where: { projectId: id },
        select: {
          id: true,
          role: true,
          user: { select: { firstName: true, lastName: true, avatarUrl: true } },
        },
      }),
      prisma.message.findMany({
        where: { projectId: id },
        select: { id: true, content: true, sentAt: true },
        orderBy: { sentAt: 'desc' },
        take: 50,
      }),
    ])
    return { deliverables, members, messages }
  }

  if (entityType === 'conversation') {
    const messages = await prisma.message.findMany({
      where: { conversationId: id },
      select: { id: true, content: true, sentAt: true, platform: true },
      orderBy: { sentAt: 'desc' },
      take: 50,
    })
    return { messages }
  }

  return {}
}

export async function restoreEntity(entityType: TrashEntityType, id: string) {
  const config = ENTITY_CONFIG[entityType]
  const model = prisma[config.model] as any

  if (entityType === 'account') {
    const account = await model.findUniqueOrThrow({ where: { id }, select: { deletedAt: true } })
    const accountDeletedAt = account.deletedAt

    const ownedByAccount = { OR: [{ accountId: id }, { project: { accountId: id } }] }
    const trashedWithAccount = { deletedAt: { gte: accountDeletedAt } }
    await prisma.$transaction([
      bumpUpdatedSeqWhere(
        prisma,
        Prisma.sql`(m."accountId" = ${id} OR m."projectId" IN (SELECT p.id FROM "projects" p WHERE p."accountId" = ${id})) AND m."deletedAt" >= ${accountDeletedAt}`,
      ),
      model.update({ where: { id }, data: { deletedAt: null } }),
      prisma.project.updateMany({
        where: { accountId: id, ...trashedWithAccount },
        data: { deletedAt: null },
      }),
      prisma.deliverable.updateMany({
        where: { project: { accountId: id }, ...trashedWithAccount },
        data: { deletedAt: null },
      }),
      prisma.task.updateMany({
        where: { ...ownedByAccount, ...trashedWithAccount },
        data: { deletedAt: null },
      }),
      prisma.conversation.updateMany({
        where: { ...ownedByAccount, ...trashedWithAccount },
        data: { deletedAt: null },
      }),
      prisma.message.updateMany({
        where: { ...ownedByAccount, ...trashedWithAccount },
        data: { deletedAt: null },
      }),
      prisma.accountContact.updateMany({
        where: { accountId: id, ...trashedWithAccount },
        data: { deletedAt: null },
      }),
    ])
  } else {
    await model.update({ where: { id }, data: { deletedAt: null } })
  }
}
