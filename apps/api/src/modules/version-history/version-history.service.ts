import type {
  VersionHistoryPage,
  VersionHistorySelection,
  VersionHistorySubject,
} from '@agencyos/types'
import {
  normalizeVersionSnapshot,
  versionSnapshotHash,
  type VersionSnapshot,
} from './version-history-content'
import { versionHistorySubjectKey } from './version-history-coordinator'
import {
  createRevisionIfChanged,
  getLatestRevision,
  getRevisionSelection,
  listRevisions,
  type ListRevisionsInput,
} from './version-history.repository'
import { getVersionHistoryRuntime } from './version-history-runtime'

export class VersionHistoryServiceError extends Error {
  constructor(
    readonly code: 'NOT_FOUND',
    message: string,
  ) {
    super(message)
  }
}

const subjectLocks = new Map<string, Promise<void>>()

async function ensureCurrentVersion(subject: VersionHistorySubject): Promise<void> {
  const runtime = getVersionHistoryRuntime()
  await runtime.flush(subject)
  if (await getLatestRevision(subject)) return

  const capture = await runtime.capture(subject)
  const snapshot = normalizeVersionSnapshot(subject, capture.snapshot)
  await createRevisionIfChanged({
    subject,
    snapshot,
    contentHash: versionSnapshotHash(snapshot),
    primaryEditorId: capture.primaryEditorId,
    contributorIds: capture.primaryEditorId ? [capture.primaryEditorId] : [],
    trigger: 'BASELINE',
  })
}

export async function listVersionHistory(
  subject: VersionHistorySubject,
  input: ListRevisionsInput,
): Promise<VersionHistoryPage> {
  await ensureCurrentVersion(subject)
  return listRevisions(subject, input)
}

export async function getVersionHistorySelection(
  subject: VersionHistorySubject,
  revisionId: string,
): Promise<VersionHistorySelection> {
  const selection = await getRevisionSelection(subject, revisionId)
  if (!selection) throw new VersionHistoryServiceError('NOT_FOUND', 'Revision not found')
  return selection
}

export async function restoreVersion(input: {
  subject: VersionHistorySubject
  revisionId: string
  actorId: string
}): Promise<{ revisionId: string }> {
  return withSubjectLock(input.subject, async () => {
    const selection = await getVersionHistorySelection(input.subject, input.revisionId)
    const runtime = getVersionHistoryRuntime()
    await runtime.flush(input.subject)
    await captureSafetyRevision(input.subject)

    const snapshot: VersionSnapshot = {
      title: selection.revision.title,
      content: selection.revision.content,
    }
    await runtime.replace({ subject: input.subject, actorId: input.actorId, snapshot })
    const normalized = normalizeVersionSnapshot(input.subject, snapshot)
    const result = await createRevisionIfChanged({
      subject: input.subject,
      snapshot: normalized,
      contentHash: versionSnapshotHash(normalized),
      primaryEditorId: input.actorId,
      contributorIds: [input.actorId],
      trigger: 'RESTORE',
      restoredFromId: selection.revision.id,
    })
    const latest = result.revision ?? (await getLatestRevision(input.subject))
    if (!latest) throw new VersionHistoryServiceError('NOT_FOUND', 'Revision not found')
    return { revisionId: latest.id }
  })
}

async function captureSafetyRevision(subject: VersionHistorySubject): Promise<void> {
  const capture = await getVersionHistoryRuntime().capture(subject)
  const snapshot = normalizeVersionSnapshot(subject, capture.snapshot)
  await createRevisionIfChanged({
    subject,
    snapshot,
    contentHash: versionSnapshotHash(snapshot),
    primaryEditorId: capture.primaryEditorId,
    contributorIds: capture.primaryEditorId ? [capture.primaryEditorId] : [],
    trigger: 'AUTO',
  })
}

async function withSubjectLock<T>(
  subject: VersionHistorySubject,
  operation: () => Promise<T>,
): Promise<T> {
  const key = versionHistorySubjectKey(subject)
  const previous = subjectLocks.get(key) ?? Promise.resolve()
  let release!: () => void
  const current = new Promise<void>((resolve) => {
    release = resolve
  })
  const tail = previous.then(() => current)
  subjectLocks.set(key, tail)
  await previous

  try {
    return await operation()
  } finally {
    release()
    if (subjectLocks.get(key) === tail) subjectLocks.delete(key)
  }
}
