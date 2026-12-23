import type { User } from '@agencyos/types'

const SYSTEM_EMAIL_SUFFIX = '@system.agencyos'

export const isSystemAccount = (user: Pick<User, 'email'>) =>
  Boolean(user.email?.toLowerCase().endsWith(SYSTEM_EMAIL_SUFFIX))
