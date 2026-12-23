import type { HocuspocusProvider } from '@hocuspocus/provider'
import type * as Y from 'yjs'

export const TASK_COLLABORATION_FIELDS = [
  'description',
  'releaseNotes',
  'stepsToReproduce',
  'rootCause',
  'howItIsFixed',
] as const

export type TaskCollaborationField = (typeof TASK_COLLABORATION_FIELDS)[number]

export type TaskCollaborationStatus = 'disabled' | 'connecting' | 'live' | 'reconnecting' | 'error'

export interface TaskCollaborationUser {
  id: string
  name: string
  avatarUrl: string | null
  color: string
  activeField: string | null
}

export interface TaskCollaborator extends TaskCollaborationUser {
  clientId: number
}

export interface TaskCollaborationState {
  document: Y.Doc | null
  provider: HocuspocusProvider | null
  status: TaskCollaborationStatus
  collaborators: TaskCollaborator[]
  setActiveField(field: string | null): void
}
