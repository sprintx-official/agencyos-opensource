export type PatScope = 'bd:read' | 'bd:redact-finance' | 'finance:read' | 'computer:receive'

export interface PersonalAccessTokenSummary {
  id: string
  name: string
  prefix: string // first 8 chars of token, shown for identification
  scopes: PatScope[]
  lastUsedAt: string | null
  expiresAt: string | null
  createdAt: string
}

export interface PersonalAccessTokenCreatedResponse {
  token: PersonalAccessTokenSummary
  fullToken: string // returned exactly once on creation
}
