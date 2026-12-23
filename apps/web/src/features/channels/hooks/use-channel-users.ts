import { useAllUsers } from '@/shared/hooks/use-all-users'
import type { User } from '@agencyos/types'

export function useChannelUsers(enabled: boolean) {
  return useAllUsers<User>({ enabled })
}
