import { useMemo } from 'react'
import { useAllUsers } from '@/shared/hooks/use-all-users'
import { isClient } from '@/shared/lib/feature-flags'
import { useAuthStore } from '@/shared/lib/auth'
import type { LookupMap } from '@/shared/components/filter'
import { useTeamsQuery } from '@/features/teams/hooks/use-teams-query'
import { useProjectsListQuery } from '../hooks/use-task-queries'
import type { UserInfo } from '../types'

export function useTaskFilterLookups(): LookupMap {
  const { user } = useAuthStore()
  const readOnly = isClient(user?.role)

  const { data: users = [] } = useAllUsers<UserInfo>({ enabled: !readOnly })
  const { data: projectsResp } = useProjectsListQuery()
  const { data: teams = [] } = useTeamsQuery()

  return useMemo<LookupMap>(() => {
    const projects = projectsResp?.data ?? []
    return {
      assignedToId: new Map<string, string>([
        ...users.map((u) => [u.id, `${u.firstName} ${u.lastName}`.trim()] as [string, string]),
        ...teams.map((t) => [`team:${t.id}`, t.name] as [string, string]),
      ]),
      projectId: new Map(projects.map((p) => [p.id, p.name])),
    }
  }, [users, projectsResp, teams])
}
