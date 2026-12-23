import type { HocuspocusProvider } from '@hocuspocus/provider'
import type * as Y from 'yjs'

export type DocumentCollaborationStatus =
  | 'disabled'
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'error'

export interface DocumentCollaborationUser {
  id: string
  name: string
  avatarUrl: string | null
  color: string
  activeField: 'body' | null
}

export interface DocumentCollaborator extends DocumentCollaborationUser {
  clientId: number
}

export interface DocumentCollaborationState {
  enabled: boolean
  document: Y.Doc | null
  provider: HocuspocusProvider | null
  status: DocumentCollaborationStatus
  collaborators: DocumentCollaborator[]
  setBodyActive(active: boolean): void
}
