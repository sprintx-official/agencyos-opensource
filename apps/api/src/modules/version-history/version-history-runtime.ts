import type { VersionHistorySubject, VersionHistoryTrigger } from '@agencyos/types'
import type { Server } from '@hocuspocus/server'
import { prisma } from '../../shared/lib/prisma'
import {
  documentCollaborationDocumentToHtml,
  replaceDocumentCollaborationBody,
} from '../docs/document-collaboration-schema'
import {
  replaceTaskCollaborationField,
  taskCollaborationFieldToHtml,
} from '../tasks/task-collaboration-schema'
import { versionHistoryCoordinator } from './version-history-collaboration'
import type { VersionSnapshot } from './version-history-content'

interface VersionHistoryCapture {
  snapshot: VersionSnapshot
  primaryEditorId: string | null
}

interface VersionHistoryRuntime {
  capture(subject: VersionHistorySubject): Promise<VersionHistoryCapture>
  flush(subject: VersionHistorySubject): Promise<void>
  replace(input: {
    subject: VersionHistorySubject
    actorId: string
    snapshot: VersionSnapshot
  }): Promise<void>
  markChanged(input: {
    subject: VersionHistorySubject
    actorId: string
    trigger: VersionHistoryTrigger
  }): void
}

let versionHistoryRuntime: VersionHistoryRuntime | null = null

export function setVersionHistoryRuntime(runtime: VersionHistoryRuntime | null): void {
  versionHistoryRuntime = runtime
}

export function getVersionHistoryRuntime(): VersionHistoryRuntime {
  if (!versionHistoryRuntime) throw new Error('Version history runtime is not initialized')
  return versionHistoryRuntime
}

export async function markVersionHistoryChanged(input: {
  subject: VersionHistorySubject
  actorId: string
  trigger: VersionHistoryTrigger
}): Promise<boolean> {
  if (!versionHistoryRuntime) return false
  versionHistoryRuntime.markChanged(input)
  return true
}

export function createCollaborationVersionHistoryRuntime(
  collaboration: Server,
): VersionHistoryRuntime {
  const runtime: VersionHistoryRuntime = {
    flush: (subject) => versionHistoryCoordinator.flush(subject),
    capture: async (subject) => {
      if (subject.kind === 'DOCUMENT') return captureDocument(collaboration, subject.id)
      return captureTaskDescription(collaboration, subject.id)
    },
    replace: async ({ subject, actorId, snapshot }) => {
      if (subject.kind === 'DOCUMENT') {
        await prisma.doc.update({
          where: { id: subject.id },
          data: { title: snapshot.title ?? '', lastEditedById: actorId },
        })
        await withDocumentConnection(collaboration, subject.id, actorId, (document) => {
          replaceDocumentCollaborationBody(document, snapshot.content)
        })
        return
      }

      await withTaskConnection(collaboration, subject.id, actorId, (document) => {
        replaceTaskCollaborationField(document, 'description', snapshot.content)
      })
    },
    markChanged: ({ subject, actorId, trigger }) => {
      versionHistoryCoordinator.markChanged({
        subject,
        actorId,
        trigger,
        snapshot: async () => (await runtime.capture(subject)).snapshot,
      })
    },
  }
  return runtime
}

async function captureDocument(
  collaboration: Server,
  docId: string,
): Promise<VersionHistoryCapture> {
  const doc = await prisma.doc.findFirst({
    where: { id: docId, deletedAt: null },
    select: { title: true, lastEditedById: true },
  })
  if (!doc) throw new Error('Document not found')
  return withDocumentConnection(collaboration, docId, null, (document) => ({
    snapshot: { title: doc.title, content: documentCollaborationDocumentToHtml(document) },
    primaryEditorId:
      versionHistoryCoordinator.pending({ kind: 'DOCUMENT', id: docId })?.primaryEditorId ??
      doc.lastEditedById,
  }))
}

async function captureTaskDescription(
  collaboration: Server,
  taskId: string,
): Promise<VersionHistoryCapture> {
  const task = await prisma.task.findFirst({
    where: { id: taskId, deletedAt: null },
    select: { assignedById: true },
  })
  if (!task) throw new Error('Task not found')
  return withTaskConnection(collaboration, taskId, null, (document) => ({
    snapshot: { title: null, content: taskCollaborationFieldToHtml(document, 'description') },
    primaryEditorId:
      versionHistoryCoordinator.pending({ kind: 'TASK_DESCRIPTION', id: taskId })
        ?.primaryEditorId ?? task.assignedById,
  }))
}

async function withDocumentConnection<T>(
  collaboration: Server,
  docId: string,
  actorId: string | null,
  operation: (document: import('yjs').Doc) => T,
): Promise<T> {
  const connection = await collaboration.hocuspocus.openDirectConnection(`doc:${docId}`, {
    docId,
    role: 'SERVER',
    permission: 'EDIT',
    ...(actorId ? { userId: actorId } : {}),
  })
  try {
    let result!: T
    await connection.transact((document) => {
      result = operation(document)
    })
    return result
  } finally {
    await connection.disconnect()
  }
}

async function withTaskConnection<T>(
  collaboration: Server,
  taskId: string,
  actorId: string | null,
  operation: (document: import('yjs').Doc) => T,
): Promise<T> {
  const connection = await collaboration.hocuspocus.openDirectConnection(`task:${taskId}`, {
    taskId,
    role: 'SERVER',
    ...(actorId ? { userId: actorId } : {}),
  })
  try {
    let result!: T
    await connection.transact((document) => {
      result = operation(document)
    })
    return result
  } finally {
    await connection.disconnect()
  }
}
