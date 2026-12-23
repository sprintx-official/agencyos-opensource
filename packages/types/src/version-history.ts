export type VersionHistoryTrigger = 'BASELINE' | 'AUTO' | 'RESTORE' | 'IMPORT' | 'API'

export type VersionHistorySubject =
  | { kind: 'DOCUMENT'; id: string }
  | { kind: 'TASK_DESCRIPTION'; id: string }

export interface VersionHistoryUser {
  id: string
  firstName: string
  lastName: string
  avatarUrl: string | null
}

export interface VersionHistoryRevisionSummary {
  id: string
  title: string | null
  trigger: VersionHistoryTrigger
  restoredFromId: string | null
  createdAt: string
  primaryEditor: VersionHistoryUser | null
  contributors: VersionHistoryUser[]
}

export interface VersionHistoryRevisionDetail extends VersionHistoryRevisionSummary {
  content: string
}

export interface VersionHistoryPage {
  data: VersionHistoryRevisionSummary[]
  nextCursor: string | null
}

export interface VersionHistorySelection {
  revision: VersionHistoryRevisionDetail
  comparison: VersionHistoryRevisionDetail | null
}
