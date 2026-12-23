import type {
  VersionHistoryPage,
  VersionHistorySelection,
  VersionHistorySubject,
} from '@agencyos/types'
import { api } from '@/shared/lib/api'

export function versionHistoryBasePath(subject: VersionHistorySubject): string {
  return subject.kind === 'DOCUMENT'
    ? `/docs/${subject.id}/history`
    : `/tasks/${subject.id}/description-history`
}

export async function listVersionHistoryRevisions(
  subject: VersionHistorySubject,
  cursor?: string,
): Promise<VersionHistoryPage> {
  const response = await api.get<VersionHistoryPage>(versionHistoryBasePath(subject), {
    params: { limit: 25, ...(cursor ? { cursor } : {}) },
  })
  return response.data
}

export async function getVersionHistoryRevision(
  subject: VersionHistorySubject,
  revisionId: string,
): Promise<VersionHistorySelection> {
  const response = await api.get<{ data: VersionHistorySelection }>(
    `${versionHistoryBasePath(subject)}/${revisionId}`,
  )
  return response.data.data
}

export async function restoreVersionHistoryRevision(
  subject: VersionHistorySubject,
  revisionId: string,
): Promise<{ revisionId: string }> {
  const response = await api.post<{ data: { revisionId: string } }>(
    `${versionHistoryBasePath(subject)}/${revisionId}/restore`,
  )
  return response.data.data
}
