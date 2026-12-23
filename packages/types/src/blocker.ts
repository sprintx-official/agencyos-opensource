import type { UserPublic, UserSummary } from './user'

export type BlockerStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED'

export interface BlockerInfo {
  id: string
  title: string
  blockerFrom: string | null
  description: string | null
  status: BlockerStatus
  dueDate: string | null
  assignedToId: string
  assignedById: string
  projectId: string | null
  accountId: string | null
  deliverableId: string | null
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
  assignedTo?: UserSummary | null
  assignedBy?: UserPublic | null
  project?: { id: string; name: string } | null
  account?: { id: string; name: string } | null
  deliverable?: { id: string; name: string } | null
}

export interface BlockerDeliverableOption {
  id: string
  name: string
  projectId: string
  projectName: string
  accountId: string
}
