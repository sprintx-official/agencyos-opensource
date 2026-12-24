import type { AccessRoleSummary } from './access'
import type { TeamRole } from './user'

type AuthUserBase = {
  id: string
  email: string
  firstName: string
  lastName: string
  avatarUrl: string | null
  hideFinance?: boolean
  /** Set when a custom role limits this account. */
  accessRole?: AccessRoleSummary | null
}

export type AuthUser =
  | (AuthUserBase & { role: TeamRole; accountId?: null })
  | (AuthUserBase & { role: 'CLIENT'; accountId: string })
