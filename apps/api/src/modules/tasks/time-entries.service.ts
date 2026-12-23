import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { forbidden, notFound } from '../../shared/lib/http-error'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import type { AuthRequest } from '../../shared/middleware/auth'
import { logTaskActivity } from './tasks.service'
import { canTrackTaskTime, canManageUserTaskTime, canAccessTask } from './tasks.time-access'
import { describeTimeEntryActivity } from './time-entry-activity'

type Actor = NonNullable<AuthRequest['user']>

const userInclude = { user: { select: USER_PUBLIC_SELECT } }

async function findActiveTeamUser(userId: string) {
  return prisma.user.findFirst({
    where: { id: userId, status: 'ACTIVE', role: { not: 'CLIENT' } },
    select: { id: true },
  })
}

async function findLiveTask<T extends object>(taskId: string, select: T) {
  const task = await prisma.task.findFirst({ where: { id: taskId, deletedAt: null }, select })
  if (!task) throw notFound('Task not found')
  return task
}

export async function listTimeEntries(actor: Actor, taskId: string) {
  if (!(await canAccessTask(actor, taskId))) throw notFound('Task not found')
  const entries = await prisma.timeEntry.findMany({
    where: { taskId },
    include: userInclude,
    orderBy: { date: 'desc' },
  })
  return withSignedAvatars(entries)
}

export async function createTimeEntry(
  actor: Actor,
  taskId: string,
  input: { hours: number; date: string; description?: string | null; userId?: string },
) {
  const { hours, date, description, userId } = input
  const task = await findLiveTask(taskId, {
    projectId: true,
    deliverableId: true,
    assignedToId: true,
  })
  const targetUserId = userId || actor.userId
  const isSelfLog = targetUserId === actor.userId
  const canManageTarget = isSelfLog ? false : await canManageUserTaskTime(actor, targetUserId)
  if (targetUserId !== task.assignedToId) {
    throw forbidden('Time can only be logged for the task assignee')
  }
  if (isSelfLog && !(await canAccessTask(actor, taskId))) throw notFound('Task not found')
  if (!isSelfLog && !canManageTarget) {
    throw forbidden('You can only manage time for your team members')
  }
  if (!isSelfLog && !(await findActiveTeamUser(targetUserId))) throw notFound('User not found')
  if (isSelfLog && !canTrackTaskTime(actor.role, task)) {
    throw forbidden('Builders can only track time on tasks with both a project and deliverable')
  }

  const entry = await prisma.timeEntry.create({
    data: {
      taskId,
      userId: targetUserId,
      hours,
      date: new Date(date),
      description: description || null,
      deliverableId: task.deliverableId,
      projectId: task.projectId,
    },
    include: userInclude,
  })

  await logTaskActivity(
    actor.userId,
    taskId,
    'CREATED',
    describeTimeEntryActivity(`Logged ${hours}h`, actor.userId, entry.user),
    { timeEntryId: entry.id, hours, userId: targetUserId },
  )
  return withSignedAvatars(entry)
}

export async function updateTimeEntry(
  actor: Actor,
  taskId: string,
  entryId: string,
  input: { hours?: number; date?: string; description?: string | null; userId?: string },
) {
  const { hours, date, description, userId } = input
  const task = await findLiveTask(taskId, { assignedToId: true })
  const entry = await prisma.timeEntry.findFirst({
    where: { id: entryId, taskId },
    select: { id: true, userId: true },
  })
  if (!entry) throw notFound('Time entry not found')

  const nextUserId = userId ?? entry.userId
  if (userId !== undefined && nextUserId !== entry.userId && nextUserId !== task.assignedToId) {
    throw forbidden('Time entries can only stay with the original user or task assignee')
  }
  if (
    !(await canManageUserTaskTime(actor, entry.userId)) ||
    (userId !== undefined && !(await canManageUserTaskTime(actor, userId)))
  ) {
    throw forbidden('You can only manage time for assigned team member tasks')
  }
  if (userId && !(await findActiveTeamUser(userId))) throw notFound('User not found')

  const updated = await prisma.timeEntry.update({
    where: { id: entryId },
    data: {
      ...(userId !== undefined ? { userId } : {}),
      ...(hours !== undefined ? { hours } : {}),
      ...(date !== undefined ? { date: new Date(date) } : {}),
      ...(description !== undefined ? { description: description || null } : {}),
    },
    include: userInclude,
  })

  await logTaskActivity(
    actor.userId,
    taskId,
    'UPDATED',
    describeTimeEntryActivity(`Updated ${updated.hours}h log`, actor.userId, updated.user),
    { timeEntryId: entryId, userId: nextUserId },
  )
  return withSignedAvatars(updated)
}

export async function deleteTimeEntry(actor: Actor, taskId: string, entryId: string) {
  await findLiveTask(taskId, { assignedToId: true })
  const entry = await prisma.timeEntry.findFirst({
    where: { id: entryId, taskId },
    select: { id: true, userId: true, hours: true, user: { select: USER_PUBLIC_SELECT } },
  })
  if (!entry) throw notFound('Time entry not found')
  if (!(await canManageUserTaskTime(actor, entry.userId))) {
    throw forbidden('You can only manage time for assigned team member tasks')
  }

  await prisma.timeEntry.delete({ where: { id: entryId } })
  await logTaskActivity(
    actor.userId,
    taskId,
    'DELETED',
    describeTimeEntryActivity(`Deleted ${entry.hours}h log`, actor.userId, entry.user),
    { timeEntryId: entryId, userId: entry.userId },
  )
}
