import type { VersionHistorySubject } from '@agencyos/types'
import type * as Y from 'yjs'
import { prisma } from '../../shared/lib/prisma'
import { documentCollaborationDocumentToHtml } from '../docs/document-collaboration-schema'
import { taskCollaborationFieldToHtml } from '../tasks/task-collaboration-schema'
import { VersionHistoryCoordinator } from './version-history-coordinator'
import { versionSnapshotHash } from './version-history-content'
import type { PendingVersionHistoryState } from './version-history-pending'

interface StoredPendingVersionHistory {
  pendingHistoryStartedAt: Date | null
  pendingHistoryLastChangedAt: Date | null
  pendingHistoryPrimaryEditorId: string | null
  pendingHistoryContributorIds: string[]
}

interface ObserveCollaborationChangeInput {
  documentName: string
  document: Y.Doc
  actorId: string
}

const taskDescriptionHashes = new Map<string, string>()

export let versionHistoryCoordinator = createCoordinator()

export async function observeCollaborationChange({
  documentName,
  document,
  actorId,
}: ObserveCollaborationChangeInput): Promise<void> {
  const subject = subjectForDocumentName(documentName)

  if (subject.kind === 'TASK_DESCRIPTION') {
    const snapshot = taskSnapshot(document)
    const hash = versionSnapshotHash(snapshot)
    if (taskDescriptionHashes.get(subject.id) === hash) return
    taskDescriptionHashes.set(subject.id, hash)
    versionHistoryCoordinator.markChanged({
      subject,
      actorId,
      snapshot: () => taskSnapshot(document),
    })
    return
  }

  versionHistoryCoordinator.markChanged({
    subject,
    actorId,
    snapshot: () => documentSnapshot(subject.id, document),
  })
}

export function hydrateHistoryForDocumentName(
  documentName: string,
  document: Y.Doc,
  pending: PendingVersionHistoryState | null,
): void {
  const subject = subjectForDocumentName(documentName)
  if (subject.kind === 'TASK_DESCRIPTION') {
    const snapshot = taskSnapshot(document)
    taskDescriptionHashes.set(subject.id, versionSnapshotHash(snapshot))
    if (pending) {
      versionHistoryCoordinator.hydrate(subject, pending, () => taskSnapshot(document))
    }
    return
  }

  if (pending) {
    versionHistoryCoordinator.hydrate(subject, pending, () =>
      documentSnapshot(subject.id, document),
    )
  }
}

export function pendingHistoryForDocumentName(
  documentName: string,
): PendingVersionHistoryState | null {
  return versionHistoryCoordinator.pending(subjectForDocumentName(documentName))
}

export function pendingHistoryFromStorage(
  stored: StoredPendingVersionHistory | null,
): PendingVersionHistoryState | null {
  if (
    !stored?.pendingHistoryStartedAt ||
    !stored.pendingHistoryLastChangedAt ||
    !stored.pendingHistoryContributorIds?.length
  ) {
    return null
  }

  return {
    windowStartedAt: stored.pendingHistoryStartedAt,
    lastChangedAt: stored.pendingHistoryLastChangedAt,
    primaryEditorId: stored.pendingHistoryPrimaryEditorId,
    contributorIds: stored.pendingHistoryContributorIds,
    trigger: 'AUTO',
  }
}

export function pendingHistoryStorageData(pending: PendingVersionHistoryState | null) {
  return {
    pendingHistoryStartedAt: pending?.windowStartedAt ?? null,
    pendingHistoryLastChangedAt: pending?.lastChangedAt ?? null,
    pendingHistoryPrimaryEditorId: pending?.primaryEditorId ?? null,
    pendingHistoryContributorIds: pending?.contributorIds ?? [],
  }
}

export function destroyVersionHistoryCollaboration(): void {
  taskDescriptionHashes.clear()
  versionHistoryCoordinator.destroy()
  versionHistoryCoordinator = createCoordinator()
}

function createCoordinator(): VersionHistoryCoordinator {
  return new VersionHistoryCoordinator({ onCleared: clearPersistedPendingHistory })
}

function subjectForDocumentName(documentName: string): VersionHistorySubject {
  if (documentName.startsWith('doc:') && documentName.length > 4) {
    return { kind: 'DOCUMENT', id: documentName.slice(4) }
  }
  if (documentName.startsWith('task:') && documentName.length > 5) {
    return { kind: 'TASK_DESCRIPTION', id: documentName.slice(5) }
  }
  throw new Error('Invalid collaboration document name')
}

function taskSnapshot(document: Y.Doc) {
  return {
    title: null,
    content: taskCollaborationFieldToHtml(document, 'description'),
  }
}

async function documentSnapshot(docId: string, document: Y.Doc) {
  const content = documentCollaborationDocumentToHtml(document)
  const doc = await prisma.doc.findFirst({
    where: { id: docId, deletedAt: null },
    select: { title: true },
  })
  if (!doc) throw new Error('Document not found')
  return { title: doc.title, content }
}

async function clearPersistedPendingHistory(
  subject: VersionHistorySubject,
  pending: PendingVersionHistoryState,
): Promise<void> {
  const where = {
    pendingHistoryStartedAt: pending.windowStartedAt,
    pendingHistoryLastChangedAt: pending.lastChangedAt,
  }
  const data = pendingHistoryStorageData(null)

  if (subject.kind === 'DOCUMENT') {
    await prisma.docCollaborationDocument.updateMany({
      where: { docId: subject.id, ...where },
      data,
    })
    return
  }

  await prisma.taskCollaborationDocument.updateMany({
    where: { taskId: subject.id, ...where },
    data,
  })
}
