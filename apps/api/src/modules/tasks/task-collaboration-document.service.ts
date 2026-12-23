import type { Prisma } from '@prisma/client'
import * as Y from 'yjs'

import { prisma } from '../../shared/lib/prisma'
import {
  hydrateHistoryForDocumentName,
  pendingHistoryFromStorage,
  pendingHistoryStorageData,
} from '../version-history/version-history-collaboration'
import type { PendingVersionHistoryState } from '../version-history/version-history-pending'
import {
  TASK_COLLABORATION_FIELDS,
  createTaskCollaborationDocument,
  normalizeTaskCollaborationFieldHtml,
  taskCollaborationDocumentToHtml,
  type TaskCollaborationField,
  type TaskCollaborationHtml,
} from './task-collaboration-schema'

interface StoreTaskCollaborationDocumentInput {
  taskId: string
  document: Y.Doc
  actorId: string | null
  pendingHistory?: PendingVersionHistoryState | null
}

export interface TaskCollaborationRuntime {
  replaceFields(input: {
    taskId: string
    actorId: string
    fields: Partial<Record<TaskCollaborationField, string>>
  }): Promise<void>
}

let taskCollaborationRuntime: TaskCollaborationRuntime | null = null

const collaborationFieldSelect = Object.fromEntries(
  TASK_COLLABORATION_FIELDS.map((field) => [field, true]),
) as Record<TaskCollaborationField, true>

const activityLabels: Record<TaskCollaborationField, string> = {
  description: 'description',
  releaseNotes: 'release notes',
  stepsToReproduce: 'steps to reproduce',
  rootCause: 'root cause',
  howItIsFixed: 'fix details',
}

export function setTaskCollaborationRuntime(runtime: TaskCollaborationRuntime | null): void {
  taskCollaborationRuntime = runtime
}

export function isTaskCollaborationRuntimeEnabled(): boolean {
  return taskCollaborationRuntime !== null
}

export async function replaceCollaborativeFieldsFromRest(input: {
  taskId: string
  actorId: string
  fields: Partial<Record<TaskCollaborationField, string>>
}): Promise<boolean> {
  if (!taskCollaborationRuntime || Object.keys(input.fields).length === 0) return false
  await taskCollaborationRuntime.replaceFields(input)
  return true
}

export async function loadTaskCollaborationDocument(taskId: string): Promise<Y.Doc> {
  const task = await prisma.task.findFirst({
    where: { id: taskId, deletedAt: null },
    select: {
      id: true,
      ...collaborationFieldSelect,
      collaborationDocument: {
        select: {
          state: true,
          pendingHistoryStartedAt: true,
          pendingHistoryLastChangedAt: true,
          pendingHistoryPrimaryEditorId: true,
          pendingHistoryContributorIds: true,
        },
      },
    },
  })
  if (!task) throw new Error('Task not found')

  if (task.collaborationDocument) {
    const document = new Y.Doc()
    Y.applyUpdate(document, task.collaborationDocument.state)
    hydrateHistoryForDocumentName(
      `task:${taskId}`,
      document,
      pendingHistoryFromStorage(task.collaborationDocument),
    )
    return document
  }

  const document = createTaskCollaborationDocument(taskHtml(task))
  hydrateHistoryForDocumentName(`task:${taskId}`, document, null)
  return document
}

export async function storeTaskCollaborationDocument({
  taskId,
  document,
  actorId,
  pendingHistory = null,
}: StoreTaskCollaborationDocumentInput): Promise<void> {
  const html = taskCollaborationDocumentToHtml(document)
  const state = Buffer.from(Y.encodeStateAsUpdate(document))

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const task = await tx.task.findFirst({
      where: { id: taskId, deletedAt: null },
      select: { id: true, ...collaborationFieldSelect },
    })
    if (!task) throw new Error('Task not found')

    const pendingData = pendingHistoryStorageData(pendingHistory)
    await tx.taskCollaborationDocument.upsert({
      where: { taskId },
      create: { taskId, state, ...pendingData },
      update: { state, ...pendingData },
    })
    await tx.task.update({ where: { id: taskId }, data: html })

    for (const field of TASK_COLLABORATION_FIELDS) {
      const previous = normalizeTaskCollaborationFieldHtml(field, task[field] ?? '')
      if (previous === html[field]) continue
      const label = activityLabels[field]
      await tx.activityLog.create({
        data: {
          userId: actorId,
          action: 'UPDATED',
          entityType: 'TASK',
          entityId: taskId,
          description: hasRichContent(html[field]) ? `Updated ${label}` : `Cleared ${label}`,
          metadata: { field },
        },
      })
    }
  })
}

function taskHtml(
  task: Partial<Record<TaskCollaborationField, string | null>>,
): TaskCollaborationHtml {
  return Object.fromEntries(
    TASK_COLLABORATION_FIELDS.map((field) => [field, task[field] ?? '']),
  ) as TaskCollaborationHtml
}

function hasRichContent(html: string): boolean {
  const text = html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;/g, '')
    .trim()
  return text.length > 0 || /<(audio|iframe|img|video)\b/i.test(html)
}
