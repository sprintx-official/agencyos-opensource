import type { VersionHistorySubject, VersionHistoryTrigger } from '@agencyos/types'
import type { VersionSnapshot } from './version-history-content'

export interface PendingVersionHistoryState {
  windowStartedAt: Date
  lastChangedAt: Date
  primaryEditorId: string | null
  contributorIds: string[]
  trigger: VersionHistoryTrigger
}

export interface VersionHistoryChange {
  subject: VersionHistorySubject
  actorId: string
  snapshot: () => VersionSnapshot | Promise<VersionSnapshot>
  trigger?: VersionHistoryTrigger
}
