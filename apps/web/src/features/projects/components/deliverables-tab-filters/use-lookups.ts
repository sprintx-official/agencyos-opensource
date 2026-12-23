import { useMemo } from 'react'
import { useAllUsers } from '@/shared/hooks/use-all-users'
import type { LookupMap } from '@/shared/components/filter'
import type { UserInfo } from '@agencyos/types'

export function useDeliverableFilterLookups(): LookupMap {
  const { data: users = [] } = useAllUsers<UserInfo>()
  return useMemo<LookupMap>(
    () => ({
      assignee: new Map(users.map((u) => [u.id, `${u.firstName} ${u.lastName}`.trim()])),
    }),
    [users],
  )
}
