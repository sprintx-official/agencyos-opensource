import { prisma } from '../../shared/lib/prisma'
import { isBdEquivalent, SALES_ROLES } from '@agencyos/types'
import { emptyToNull } from '../../shared/lib/utils'
import { USER_SELECT, USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { postCelebration } from '../project-chat/celebrations.service'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { dispatch } from '../notifications/notification-dispatcher'
import { computeUnreadCounts } from './projects-unread.service'
import { attachTrackedTaskHours } from '../deliverables/deliverable-task-hours'
import { getProjectTrackedHours } from './project-time-hours'

const DELIVERABLE_FINANCIAL_FIELDS = [
  'budget',
  'hourlyRate',
  'tip',
  'salesChannelId',
  'platformOrderId',
  'bookingMonth',
  'orderAcceptedOn',
  'actualDeliveredOn',
] as const

const ROLES_WITH_FINANCIALS = new Set<string>(SALES_ROLES)

type ProjectWithDeliverables = {
  deliverables?: Record<string, unknown>[]
  [key: string]: unknown
}

export function stripFieldsByRole<T extends ProjectWithDeliverables | null | undefined>(
  project: T,
  role: string,
): T {
  if (!project) return project
  if (ROLES_WITH_FINANCIALS.has(role)) return { ...project }
  const out: ProjectWithDeliverables = { ...project }
  if (Array.isArray(out.deliverables)) {
    out.deliverables = out.deliverables.map((d) => {
      const clone: Record<string, unknown> = { ...d }
      for (const f of DELIVERABLE_FINANCIAL_FIELDS) delete clone[f]
      if (role === 'CLIENT') clone.salesChannel = undefined
      return clone
    })
  }
  if (role === 'CLIENT') {
    out.salesChannelId = undefined
    out.salesChannel = undefined
    if (out.createdBy && typeof out.createdBy === 'object') {
      const cb = out.createdBy as Record<string, unknown>
      out.createdBy = {
        id: cb.id,
        firstName: cb.firstName,
        lastName: cb.lastName,
        avatarUrl: cb.avatarUrl,
      }
    }
    if (Array.isArray(out.members)) {
      out.members = out.members.map((m) => {
        const member = m as Record<string, unknown>
        if (member.user && typeof member.user === 'object') {
          const u = member.user as Record<string, unknown>
          return {
            ...member,
            user: {
              id: u.id,
              firstName: u.firstName,
              lastName: u.lastName,
              avatarUrl: u.avatarUrl,
            },
          }
        }
        return member
      })
    }
  }
  return out as T
}

export function projectRoleWhereClause(
  userId: string,
  role: string,
  clientProjectIds?: readonly string[],
) {
  if (role === 'CLIENT') {
    return { id: { in: [...(clientProjectIds ?? [])] } }
  }
  if (role === 'BUILDER' || role === 'HR') {
    return { members: { some: { userId } } }
  }
  if (isBdEquivalent(role) && role !== 'BD_MANAGER') {
    return {
      OR: [
        { createdById: userId },
        { members: { some: { userId } } },
        { account: { OR: [{ createdById: userId }, { assignments: { some: { userId } } }] } },
      ],
    }
  }
  return {}
}

export async function listProjects(params: {
  userId: string
  role: string
  page: number
  limit: number
  status?: string
  accountId?: string
  search?: string
  clientProjectIds?: readonly string[]
}) {
  const { userId, role, page, limit, status, accountId, search, clientProjectIds } = params
  const skip = (page - 1) * limit

  const where: Record<string, unknown> = {
    deletedAt: null,
    ...(role === 'CLIENT'
      ? { id: { in: [...(clientProjectIds ?? [])] } }
      : projectRoleWhereClause(userId, role)),
  }
  if (status) where.status = status
  if (accountId) where.accountId = accountId
  if (search) where.name = { contains: search, mode: 'insensitive' }

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      include: {
        account: { select: { id: true, name: true } },
        members: {
          include: {
            user: { select: USER_SELECT },
          },
        },
        deliverables: { where: { deletedAt: null }, select: { id: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.project.count({ where }),
  ])

  let unreadByProject: Record<string, number> = {}
  try {
    unreadByProject = await computeUnreadCounts(
      userId,
      projects.map((p: (typeof projects)[number]) => p.id),
    )
  } catch (err) {
    logger.error({ err }, 'computeUnreadCounts failed, returning zeros')
  }
  const enriched = projects.map((p: (typeof projects)[number]) => ({
    ...p,
    unreadCount: unreadByProject[p.id] ?? 0,
  }))
  return { projects: enriched, total }
}

export async function quickCreateProject(name: string, accountId: string, createdById: string) {
  const account = await prisma.account.findFirst({ where: { id: accountId, deletedAt: null } })
  if (!account) return null

  return prisma.project.create({
    data: { name, accountId, createdById },
  })
}

export async function getProjectById(
  id: string,
  userId: string,
  role: string,
  clientProjectIds?: readonly string[],
) {
  const project = await prisma.project.findFirst({
    where: { id, deletedAt: null, ...projectRoleWhereClause(userId, role, clientProjectIds) },
    include: {
      account: { select: { id: true, name: true } },
      members: {
        include: {
          user: { select: USER_SELECT },
        },
      },
      deliverables: {
        where: { deletedAt: null },
        include: {
          assignedTo: { select: USER_PUBLIC_SELECT },
          salesChannel: { select: { id: true, name: true, platform: true } },
        },
        orderBy: { order: 'asc' },
      },
      createdBy: { select: USER_SELECT },
    },
  })

  if (!project) return null
  const deliverables = await attachTrackedTaskHours(
    project.deliverables as Array<Record<string, unknown> & { id: string }>,
  )
  if (role === 'CLIENT') return { ...project, deliverables }

  const totalTrackedHours = await getProjectTrackedHours(id)
  return { ...project, deliverables, totalTrackedHours }
}

export async function createProject(
  body: Record<string, unknown>,
  createdById: string,
  _role: string,
) {
  const cleanBody = emptyToNull(body, ['description'])

  return prisma.project.create({
    data: { ...cleanBody, createdById },
    include: {
      account: { select: { id: true, name: true } },
      members: {
        include: {
          user: { select: USER_SELECT },
        },
      },
      deliverables: { orderBy: { order: 'asc' } },
    },
  })
}

export async function findProjectForUpdate(
  id: string,
  userId: string,
  role: string,
  clientProjectIds?: readonly string[],
) {
  if (role === 'CLIENT') {
    if (!clientProjectIds?.includes(id)) return null
    return prisma.project.findFirst({ where: { id, deletedAt: null } })
  }
  if (role === 'BUILDER') {
    return prisma.project.findFirst({
      where: { id, deletedAt: null, members: { some: { userId } } },
    })
  }
  if (isBdEquivalent(role) && role !== 'BD_MANAGER') {
    return prisma.project.findFirst({
      where: {
        id,
        deletedAt: null,
        OR: [{ createdById: userId }, { members: { some: { userId } } }],
      },
    })
  }
  return prisma.project.findFirst({ where: { id, deletedAt: null } })
}

export async function updateProject(
  id: string,
  body: Record<string, unknown>,
  _role: string,
  actorId?: string,
) {
  const data = { ...body }

  let prev: { status: string; name: string; createdById: string } | null = null
  if (
    typeof data.status === 'string' ||
    typeof data.name === 'string' ||
    typeof data.createdById === 'string'
  ) {
    prev = await prisma.project.findUnique({
      where: { id },
      select: { status: true, name: true, createdById: true },
    })
  }

  const updated = await prisma.project.update({
    where: { id },
    data,
    include: {
      account: { select: { id: true, name: true } },
      members: {
        include: {
          user: { select: USER_SELECT },
        },
      },
      deliverables: { where: { deletedAt: null }, orderBy: { order: 'asc' } },
    },
  })

  if (actorId && prev && prev.status !== updated.status) {
    if (prev.status === 'PENDING' && updated.status === 'IN_PROGRESS') {
      await postCelebration({
        projectId: updated.id,
        kind: 'project_won',
        actorId,
        subjectId: updated.id,
        subjectName: updated.name,
      })
    } else if (updated.status === 'COMPLETED') {
      await postCelebration({
        projectId: updated.id,
        kind: 'project_completed',
        actorId,
        subjectId: updated.id,
        subjectName: updated.name,
      })
    }
  }

  if (actorId && prev) {
    const statusChanged = prev.status !== updated.status
    const nameChanged = prev.name !== updated.name
    const ownerChanged = prev.createdById !== updated.createdById

    if (statusChanged || nameChanged || ownerChanged) {
      try {
        const recipientSet = new Set<string>()
        for (const m of updated.members) recipientSet.add(m.userId)
        recipientSet.add(updated.createdById)
        if (ownerChanged) recipientSet.add(prev.createdById)
        recipientSet.delete(actorId)

        if (recipientSet.size > 0) {
          const summary = statusChanged
            ? `Status: ${updated.status}`
            : nameChanged
              ? `Renamed to ${updated.name}`
              : 'Owner changed'
          await dispatch(getIO(), {
            recipientIds: [...recipientSet],
            type: 'PROJECT_UPDATE',
            persist: true,
            payload: {
              title: updated.name,
              body: summary,
              tag: `project:${updated.id}`,
              projectId: updated.id,
            },
          })
        }
      } catch (err) {
        logger.error({ err, projectId: updated.id }, 'PROJECT_UPDATE dispatch failed')
      }
    }
  }

  return updated
}

export async function deleteProject(id: string) {
  return prisma.project.update({ where: { id }, data: { deletedAt: new Date() } })
}

export async function findProjectForRole(projectId: string, userId: string, role: string) {
  return prisma.project.findFirst({
    where: { id: projectId, ...projectRoleWhereClause(userId, role) },
  })
}
