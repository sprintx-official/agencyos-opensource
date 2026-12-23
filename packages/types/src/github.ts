export type GitHubConnectionStatus = 'CONNECTED' | 'EXPIRED' | 'REVOKED' | 'ERROR'
export type ProjectRepositoryStatus = 'ACTIVE' | 'ACCESS_LOST'

export interface GitHubConnectionView {
  id: string
  githubUserId: string
  login: string
  avatarUrl: string | null
  status: GitHubConnectionStatus
  lastVerifiedAt: string | null
}

export interface GitHubConnectionResponse {
  enabled: boolean
  connection: GitHubConnectionView | null
}

export interface GitHubRepositoryOption {
  installationId: string
  repositoryId: string
  fullName: string
  visibility: 'public' | 'private' | 'internal'
  defaultBranch: string
}

export interface ProjectRepositoryView {
  id: string
  projectId: string
  repositoryId: string
  fullName: string
  visibility: 'public' | 'private' | 'internal'
  githubDefaultBranch: string
  configuredBranch: string
  status: ProjectRepositoryStatus
  linkedBy: { id: string; firstName: string; lastName: string }
  lastAccessedAt: string | null
  lastCommitSha: string | null
}
