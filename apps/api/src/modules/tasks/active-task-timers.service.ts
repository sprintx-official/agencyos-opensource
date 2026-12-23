import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { forbidden, notFound } from '../../shared/lib/http-error'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import type { AuthRequest } from '../../shared/middleware/auth'
import { logTaskActivity } from './tasks.service'
import { canTrackTaskTime, canManageUserTaskTime, canAccessTask } from './tasks.time-access'
import { describeTimeEntryActivity } from './time-entry-activity'

type Actor = NonNullable<AuthRequest['user']>

const timerInclude = {
  user: { select: USER_PUBLIC_SELECT },
  task: { select: { id: true, title: true } },
}

function elapsedHoursFrom(startedAt: Date, stoppedAt: Date) {
  const elapsed = Math.max(0, stoppedAt.getTime() - startedAt.getTime())
  if (elapsed === 0) return 0.01
  return Math.min(999.99, Math.max(0.01, Math.round((elapsed / 3_600_000) * 100) / 100))
}

export async function listActiveTimers(actor: Actor, taskId: string) {
  if (!(await canAccessTask(actor, taskId))) throw notFound('Task not found')
  const timers = await prisma.activeTaskTimer.findMany({
    where: { taskId },
    include: timerInclude,
    orderBy: { startedAt: 'asc' },
  })
  return withSignedAvatars(timers)
}

type StartTimerResult =
  | { conflict: { id: string; taskId: string; userId: string; startedAt: Date } }
  | { timer: unknown }

export async function startTimer(actor: Actor, taskId: string): Promise<StartTimerResult> {
  const userId = actor.userId
  const task = await prisma.task.findFirst({
    where: { id: taskId, deletedAt: null },
    select: { id: true, projectId: true, deliverableId: true, assignedToId: true },
  })
  if (!task || !(await canAccessTask(actor, taskId))) throw notFound('Task not found')
  if (task.assignedToId !== userId) throw forbidden('Only the task assignee can start this timer')
  if (!canTrackTaskTime(actor.role, task)) {
    throw forbidden('Builders can only track time on tasks with both a project and deliverable')
  }

  const existing = await prisma.activeTaskTimer.findUnique({
    where: { userId },
    include: { task: { select: { deletedAt: true } } },
  })
  if (existing?.task.deletedAt) {
    await prisma.activeTaskTimer.delete({ where: { id: existing.id } })
  } else if (existing) {
    return {
      conflict: {
        id: existing.id,
        taskId: existing.taskId,
        userId: existing.userId,
        startedAt: existing.startedAt,
      },
    }
  }

  const timer = await prisma.activeTaskTimer.create({
    data: { taskId, userId, startedAt: new Date() },
    include: timerInclude,
  })
  await logTaskActivity(userId, taskId, 'UPDATED', 'Started timer', { userId })
  return { timer: await withSignedAvatars(timer) }
}

export async function stopTimer(actor: Actor, taskId: string, requestedUserId?: string) {
  const targetUserId = requestedUserId || actor.userId
  const isSelfStop = targetUserId === actor.userId
  const task = await prisma.task.findFirst({
    where: { id: taskId, deletedAt: null },
    select: { projectId: true, deliverableId: true, assignedToId: true },
  })
  if (!task) throw notFound('Task not found')
  if (targetUserId !== task.assignedToId) {
    throw forbidden('Timers can only be stopped for the task assignee')
  }
  if (isSelfStop && !(await canAccessTask(actor, taskId))) throw notFound('Task not found')
  if (!isSelfStop && !(await canManageUserTaskTime(actor, task.assignedToId))) {
    throw forbidden('You can only stop timers for assigned team member tasks')
  }

  const timer = await prisma.activeTaskTimer.findFirst({ where: { taskId, userId: targetUserId } })
  if (!timer) throw notFound('Running timer not found')

  const stoppedAt = new Date()
  const hours = elapsedHoursFrom(timer.startedAt, stoppedAt)
  const entry = await prisma.timeEntry.create({
    data: {
      taskId,
      userId: targetUserId,
      hours,
      date: stoppedAt,
      description: null,
      deliverableId: task.deliverableId,
      projectId: task.projectId,
    },
    include: { user: { select: USER_PUBLIC_SELECT } },
  })

  await prisma.activeTaskTimer.delete({ where: { id: timer.id } })
  await logTaskActivity(
    actor.userId,
    taskId,
    'CREATED',
    describeTimeEntryActivity(`Logged ${hours}h from timer`, actor.userId, entry.user),
    { timeEntryId: entry.id, hours, userId: targetUserId },
  )
  return withSignedAvatars(entry)
}
