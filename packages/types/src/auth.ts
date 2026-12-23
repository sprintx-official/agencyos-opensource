import type { TeamRole } from './user'

type AuthUserBase = {
  id: string
  email: string
  firstName: string
  lastName: string
  avatarUrl: string | null
  hideFinance?: boolean
}

export type AuthUser =
  | (AuthUserBase & { role: TeamRole; accountId?: null })
  | (AuthUserBase & { role: 'CLIENT'; accountId: string })
