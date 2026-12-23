export type EnvKind = 'PROD' | 'STAGING' | 'DEV' | 'OTHER'
export type ShareLevel = 'VIEWER' | 'EDITOR'

export interface VaultEnvironmentShareInfo {
  id: string
  environmentId: string
  userId: string
  level: ShareLevel
  createdAt: string
  user: {
    id: string
    firstName: string
    lastName: string
    avatarUrl: string | null
  }
}

export interface VaultEnvironmentInfo {
  id: string
  accountId: string
  projectId: string | null
  name: string
  kind: EnvKind
  description: string | null
  shareWithAllMembers: boolean
  createdById: string
  createdAt: string
  updatedAt: string
  credentialCount: number
  canEdit: boolean
  canManage: boolean
  createdBy?: {
    id: string
    firstName: string
    lastName: string
    avatarUrl: string | null
  }
  shares?: VaultEnvironmentShareInfo[]
}
