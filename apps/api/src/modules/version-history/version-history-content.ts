import { createHash } from 'node:crypto'
import type { VersionHistorySubject } from '@agencyos/types'
import { normalizeDocumentCollaborationHtml } from '../docs/document-collaboration-schema'
import { normalizeTaskCollaborationFieldHtml } from '../tasks/task-collaboration-schema'

export interface VersionSnapshot {
  title: string | null
  content: string
}

export function normalizeVersionSnapshot(
  subject: VersionHistorySubject,
  snapshot: VersionSnapshot,
): VersionSnapshot {
  if (subject.kind === 'DOCUMENT') {
    return {
      title: snapshot.title,
      content: normalizeDocumentCollaborationHtml(snapshot.content),
    }
  }

  return {
    title: null,
    content: normalizeTaskCollaborationFieldHtml('description', snapshot.content),
  }
}

export function versionSnapshotHash(snapshot: VersionSnapshot): string {
  return createHash('sha256')
    .update(JSON.stringify([snapshot.title, snapshot.content]))
    .digest('hex')
}
