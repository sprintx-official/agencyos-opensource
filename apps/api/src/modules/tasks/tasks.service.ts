import { prisma } from '../../shared/lib/prisma'
import { touchAccountActivity } from '../accounts/account-activity.service'
import { emptyToNull } from '../../shared/lib/utils'
import type { Prisma, TaskStatus } from '@prisma/client'
import { notifyAssignee } from './tasks.notifications'
import { resolveTaskScope } from './tasks.scope'
import {
  accessibleTaskWhere,
  activeProjectTaskFilter,
  canWriteTask,
  logTaskActivity,
  taskAccessFilter,
  taskInclude,
  type ListTasksCtx,
} from './tasks.helpers'
export { listTasks } from './task-list.service'
import { buildTaskUpdateActivities } from './task-update-activity'
import type { CreateTaskData, UpdateTaskData } from './tasks.types'
import { maybeSpawnRecurring } from './tasks.recurring'
import {
  isTaskCollaborationRuntimeEnabled,
  replaceCollaborativeFieldsFromRest,
} from './task-collaboration-document.service'
import { TASK_COLLABORATION_FIELDS, type TaskCollaborationField } from './task-collaboration-schema'
import {
  normalizeVersionSnapshot,
  versionSnapshotHash,
} from '../version-history/version-history-content'
import { markVersionHistoryChanged } from '../version-history/version-history-runtime'

export type { CreateTaskData } from './tasks.types'

export {
  accessibleTaskWhere,
  activeProjectTaskFilter,
  canWriteTask,
  logTaskActivity,
  taskAccessFilter,
  taskInclude,
  type ListTasksCtx,
}

export async function getTaskById(ctx: ListTasksCtx, id: string) {
  return prisma.task.findFirst({
    where: { id, deletedAt: null, ...accessibleTaskWhere(ctx) },
    include: taskInclude,
  })
}

export async function findAccessibleTask(ctx: ListTasksCtx, id: string) {
  return prisma.task.findFirst({
    where: { id, deletedAt: null, ...accessibleTaskWhere(ctx) },
  })
}

// Task due/start dates are calendar dates. A bare `YYYY-MM-DD` is stored as UTC midnight so the
// day never shifts for non-UTC users; a full ISO timestamp is kept as-is.
function toTaskDate(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00.000Z`) : new Date(value)
}

export async function createTask(ctx: ListTasksCtx, body: CreateTaskData) {
  const data = emptyToNull(body, [
    'description',
    'dueDate',
    'projectId',
    'accountId',
    'deliverableId',
  ])
  const scope = await resolveTaskScope(
    ctx,
    {
      projectId: data.projectId,
      accountId: data.accountId,
      deliverableId: data.deliverableId,
    },
    { requireOpenDeliverable: true },
  )
  const initialDescription = normalizeVersionSnapshot(
    { kind: 'TASK_DESCRIPTION', id: 'new' },
    { title: null, content: data.description ?? '' },
  )

  const task = await prisma.task.create({
    data: {
      title: data.title,
      description: data.description,
      dueDate: data.dueDate ? toTaskDate(data.dueDate) : null,
      priority: data.priority || 'MEDIUM',
      type: data.type || 'TASK',
      status: data.status || 'TODO',
      completedAt: data.status === 'DONE' ? new Date() : undefined,
      assignedToId: data.assignedToId,
      assignedById: ctx.userId,
      projectId: scope.projectId,
      accountId: scope.accountId,
      deliverableId: scope.deliverableId,
      isRecurring: data.isRecurring || false,
      recurringInterval: data.isRecurring ? data.recurringInterval : null,
      startDate: data.startDate ? toTaskDate(data.startDate) : undefined,
      timeEstimate: data.timeEstimate ?? undefined,
      releaseNotes: data.releaseNotes || undefined,
      demoRecordingUrl: data.demoRecordingUrl || undefined,
      stepsToReproduce: data.stepsToReproduce || undefined,
      reproduceEvidenceUrl: data.reproduceEvidenceUrl || undefined,
      rootCause: data.rootCause || undefined,
      howItIsFixed: data.howItIsFixed || undefined,
      fixedEvidenceUrl: data.fixedEvidenceUrl || undefined,
      richTextRevisions: {
        create: {
          title: null,
          content: initialDescription.content,
          contentHash: versionSnapshotHash(initialDescription),
          trigger: 'BASELINE',
          primaryEditorId: ctx.userId,
          contributors: { create: [{ userId: ctx.userId }] },
        },
      },
    },
    include: taskInclude,
  })

  await logTaskActivity(ctx.userId, task.id, 'CREATED', `Created task "${task.title}"`)

  await touchAccountActivity(task.accountId)

  if (task.assignedToId) {
    await notifyAssignee(ctx.userId, task.assignedToId, task.id, task.title, task.projectId)
  }

  return task
}

export async function updateTask(ctx: ListTasksCtx, id: string, body: UpdateTaskData) {
  const existing = await prisma.task.findFirst({
    where: { id, deletedAt: null, ...accessibleTaskWhere(ctx) },
  })

  if (!existing) return { task: null, reason: 'NOT_FOUND' as const }
  if (!(await canWriteTask(ctx, existing))) return { task: null, reason: 'FORBIDDEN' as const }

  const data = emptyToNull(body, [
    'description',
    'dueDate',
    'projectId',
    'accountId',
    'deliverableId',
  ])
  const nextProjectId = data.projectId !== undefined ? data.projectId : (existing.projectId ?? null)
  const nextAccountId = data.accountId !== undefined ? data.accountId : (existing.accountId ?? null)
  const nextDeliverableId =
    data.deliverableId !== undefined
      ? data.deliverableId
      : data.projectId !== undefined && data.projectId !== existing.projectId
        ? null
        : (existing.deliverableId ?? null)
  const scope = await resolveTaskScope(ctx, {
    projectId: nextProjectId,
    accountId: nextAccountId,
    deliverableId: nextDeliverableId,
  })

  const collaborationEnabled = isTaskCollaborationRuntimeEnabled()
  const collaborativeFields: Partial<Record<TaskCollaborationField, string>> = {}
  if (collaborationEnabled) {
    for (const field of TASK_COLLABORATION_FIELDS) {
      if (data[field] !== undefined) collaborativeFields[field] = data[field] ?? ''
    }
  }

  const updateData: Prisma.TaskUncheckedUpdateInput = {}
  if (data.title !== undefined) updateData.title = data.title
  if (!collaborationEnabled && data.description !== undefined)
    updateData.description = data.description
  if (data.dueDate !== undefined)
    updateData.dueDate = data.dueDate ? toTaskDate(data.dueDate) : null
  if (data.priority !== undefined) updateData.priority = data.priority
  if (data.type !== undefined) updateData.type = data.type
  if (data.status !== undefined) {
    updateData.status = data.status
    if (data.status === 'DONE' && existing.status !== 'DONE') {
      updateData.completedAt = new Date()
    } else if (data.status !== 'DONE' && existing.status === 'DONE') {
      updateData.completedAt = null
    }
  }
  if (data.assignedToId !== undefined) updateData.assignedToId = data.assignedToId
  if (
    data.projectId !== undefined ||
    data.accountId !== undefined ||
    data.deliverableId !== undefined
  ) {
    updateData.projectId = scope.projectId
    updateData.accountId = scope.accountId
    updateData.deliverableId = scope.deliverableId
  }
  if (data.isRecurring !== undefined) updateData.isRecurring = data.isRecurring
  if (data.recurringInterval !== undefined) updateData.recurringInterval = data.recurringInterval
  if (data.startDate !== undefined)
    updateData.startDate = data.startDate ? toTaskDate(data.startDate) : null
  if (data.timeEstimate !== undefined) updateData.timeEstimate = data.timeEstimate
  if (!collaborationEnabled && data.releaseNotes !== undefined)
    updateData.releaseNotes = data.releaseNotes || null
  if (data.demoRecordingUrl !== undefined)
    updateData.demoRecordingUrl = data.demoRecordingUrl || null
  if (!collaborationEnabled && data.stepsToReproduce !== undefined)
    updateData.stepsToReproduce = data.stepsToReproduce || null
  if (data.reproduceEvidenceUrl !== undefined)
    updateData.reproduceEvidenceUrl = data.reproduceEvidenceUrl || null
  if (!collaborationEnabled && data.rootCause !== undefined)
    updateData.rootCause = data.rootCause || null
  if (!collaborationEnabled && data.howItIsFixed !== undefined)
    updateData.howItIsFixed = data.howItIsFixed || null
  if (data.fixedEvidenceUrl !== undefined)
    updateData.fixedEvidenceUrl = data.fixedEvidenceUrl || null

  const transitionsToDone = data.status === 'DONE' && existing.status !== 'DONE'

  const transactionResult = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (transitionsToDone) {
      const { status, completedAt, ...restData } = updateData
      const result = await tx.task.updateMany({
        where: { id, deletedAt: null, status: { not: 'DONE' } },
        data: { status, completedAt },
      })
      if (Object.keys(restData).length > 0) {
        await tx.task.update({ where: { id }, data: restData })
      }
      const updated = await tx.task.findUniqueOrThrow({ where: { id }, include: taskInclude })
      return { task: updated, didTransition: result.count === 1 }
    }
    const updated =
      Object.keys(updateData).length > 0
        ? await tx.task.update({
            where: { id },
            data: updateData,
            include: taskInclude,
          })
        : await tx.task.findUniqueOrThrow({ where: { id }, include: taskInclude })
    return { task: updated, didTransition: false }
  })
  let { task } = transactionResult
  const { didTransition } = transactionResult

  if (collaborationEnabled && Object.keys(collaborativeFields).length > 0) {
    await replaceCollaborativeFieldsFromRest({
      taskId: id,
      actorId: ctx.userId,
      fields: collaborativeFields,
    })
    if (collaborativeFields.description !== undefined) {
      await markVersionHistoryChanged({
        subject: { kind: 'TASK_DESCRIPTION', id },
        actorId: ctx.userId,
        trigger: 'API',
      })
    }
    task = { ...task, ...collaborativeFields }
  }

  const activityBody = collaborationEnabled
    ? Object.fromEntries(
        Object.entries(body).filter(
          ([field]) => !TASK_COLLABORATION_FIELDS.includes(field as TaskCollaborationField),
        ),
      )
    : body

  const activities = buildTaskUpdateActivities({
    body: activityBody,
    existing,
    updated: task,
    includeStatusChange:
      body.status !== undefined &&
      body.status !== existing.status &&
      (!transitionsToDone || didTransition),
  })
  for (const activity of activities) {
    await logTaskActivity(ctx.userId, id, activity.action, activity.description, activity.metadata)
  }
  if (body.assignedToId !== undefined && body.assignedToId !== existing.assignedToId) {
    if (typeof body.assignedToId === 'string') {
      await notifyAssignee(ctx.userId, body.assignedToId, task.id, task.title, task.projectId)
    }
  }

  let nextTaskId: string | null = null
  if (didTransition && existing.isRecurring && existing.recurringInterval) {
    nextTaskId = await maybeSpawnRecurring(existing)
  }

  await touchAccountActivity(task.accountId)

  return { task, nextTaskId, reason: null }
}

interface UpdateStatusResult {
  task: Record<string, unknown> | null
  nextTaskId: string | null
  reason: 'NOT_FOUND' | 'FORBIDDEN' | null
}

export async function updateTaskStatus(
  ctx: ListTasksCtx,
  id: string,
  status: TaskStatus,
): Promise<UpdateStatusResult> {
  const existing = await prisma.task.findFirst({
    where: { id, deletedAt: null, ...accessibleTaskWhere(ctx) },
  })

  if (!existing) return { task: null, nextTaskId: null, reason: 'NOT_FOUND' }
  if (!(await canWriteTask(ctx, existing))) {
    return { task: null, nextTaskId: null, reason: 'FORBIDDEN' }
  }

  const updateData: Prisma.TaskUncheckedUpdateInput = { status }
  if (status === 'DONE' && existing.status !== 'DONE') {
    updateData.completedAt = new Date()
  } else if (status !== 'DONE' && existing.status === 'DONE') {
    updateData.completedAt = null
  }

  const transitionsToDone = status === 'DONE' && existing.status !== 'DONE'

  const { task, didTransition } = await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      if (transitionsToDone) {
        const result = await tx.task.updateMany({
          where: { id, deletedAt: null, status: { not: 'DONE' } },
          data: updateData,
        })
        const updated = await tx.task.findUniqueOrThrow({ where: { id }, include: taskInclude })
        return { task: updated, didTransition: result.count === 1 }
      }
      const updated = await tx.task.update({
        where: { id },
        data: updateData,
        include: taskInclude,
      })
      return { task: updated, didTransition: false }
    },
  )

  const activities = buildTaskUpdateActivities({
    body: { status },
    existing,
    updated: task,
    includeStatusChange: status !== existing.status && (!transitionsToDone || didTransition),
  })
  for (const activity of activities) {
    await logTaskActivity(ctx.userId, id, activity.action, activity.description, activity.metadata)
  }

  let nextTaskId: string | null = null
  if (didTransition && existing.isRecurring && existing.recurringInterval) {
    nextTaskId = await maybeSpawnRecurring(existing)
  }

  await touchAccountActivity(task.accountId)

  return { task, nextTaskId, reason: null }
}
