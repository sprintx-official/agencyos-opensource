import { prisma } from '../../shared/lib/prisma'
import { isBdEquivalent } from '@agencyos/types'
import { USER_PUBLIC_SELECT, USER_SUMMARY_SELECT } from '../../shared/lib/prisma-selects'
import { teamLedAssigneeWhere } from '../../shared/lib/team-access'
import type { ActivityAction } from '@prisma/client'

export interface ListTasksCtx {
  userId: string
  role: string
}

export const taskInclude = {
  assignedTo: { select: USER_SUMMARY_SELECT },
  assignedBy: { select: USER_PUBLIC_SELECT },
  project: { select: { id: true, name: true, status: true } },
  account: { select: { id: true, name: true } },
  deliverable: { select: { id: true, name: true } },
  checklistItems: { orderBy: { order: 'asc' as const } },
  tags: { include: { tag: true } },
  attachments: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' as const } },
  timeEntries: {
    include: { user: { select: USER_PUBLIC_SELECT } },
    orderBy: { date: 'desc' as const },
  },
}

export function taskAccessFilter(userId: string, role: string) {
  if (role === 'OWNER' || role === 'HR') return {}
  if (role === 'BD_MANAGER') {
    return {
      OR: [
        { accountId: { not: null } },
        { projectId: { not: null } },
        { assignedToId: userId },
        { assignedById: userId },
        teamLedAssigneeWhere(userId),
      ],
    }
  }
  if (isBdEquivalent(role)) {
    return {
      OR: [
        { assignedToId: userId },
        { project: { createdById: userId } },
        { project: { members: { some: { userId } } } },
        {
          project: {
            account: { OR: [{ createdById: userId }, { assignments: { some: { userId } } }] },
          },
        },
        teamLedAssigneeWhere(userId),
      ],
    }
  }
  return {
    OR: [
      { project: { members: { some: { userId } } } },
      {
        projectId: null,
        OR: [{ assignedToId: userId }, { assignedById: userId }, teamLedAssigneeWhere(userId)],
      },
    ],
  }
}

export function activeProjectTaskFilter() {
  return {
    OR: [{ projectId: null }, { project: { is: { deletedAt: null } } }],
  }
}

export function accessibleTaskWhere(ctx: ListTasksCtx) {
  return {
    AND: [activeProjectTaskFilter(), taskAccessFilter(ctx.userId, ctx.role)],
  }
}

export async function canWriteTask(
  ctx: ListTasksCtx,
  _task: { assignedToId: string | null },
): Promise<boolean> {
  return ctx.role !== 'CLIENT'
}

export async function logTaskActivity(
  userId: string,
  taskId: string,
  action: ActivityAction,
  description: string,
  metadata?: Record<string, unknown>,
) {
  await prisma.activityLog.create({
    data: {
      userId,
      action,
      entityType: 'TASK',
      entityId: taskId,
      description,
      metadata: metadata ?? {},
    },
  })
}
