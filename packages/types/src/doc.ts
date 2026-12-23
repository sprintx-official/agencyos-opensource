export type DocPermission = 'VIEW' | 'EDIT'

export interface DocInfo {
  id: string
  title: string
  content: string
  createdById: string
  projectId: string | null
  accountId: string | null
  deliverableId: string | null
  parentId: string | null
  inheritsSharing: boolean
  children?: DocInfo[]
  isPublic: boolean
  publicSlug: string | null
  isPinned: boolean
  order: number
  lastEditedById: string
  createdAt: string
  updatedAt: string
  createdBy?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null
  lastEditedBy?: {
    id: string
    firstName: string
    lastName: string
    avatarUrl?: string | null
  } | null
  project?: { id: string; name: string } | null
  account?: { id: string; name: string } | null
  deliverable?: { id: string; name: string } | null
  tags?: DocTagInfo[]
  shares?: DocShareInfo[]
  views?: DocViewInfo[]
  childCount?: number
  accessPermission?: 'VIEW' | 'EDIT' | 'CREATOR'
}

export interface DocTagInfo {
  id: string
  name: string
  color: string | null
  createdById: string
}

export interface DocShareInfo {
  id: string
  docId: string
  userId: string
  permission: DocPermission
  user?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null
}

export interface DocViewInfo {
  id: string
  docId: string
  userId: string
  viewedAt: string
  user?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null
}
