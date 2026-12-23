import { useMemo } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import type { LookupMap } from '@/shared/components/filter'
import { useTeamsQuery } from '@/features/teams/hooks/use-teams-query'
import { useBlockerProjects, useBlockerUsers } from '../hooks/use-blockers'

export function useBlockerFilterLookups(): LookupMap {
  const isClient = useAuthStore((s) => s.user?.role === 'CLIENT')
  const { data: users = [] } = useBlockerUsers(!isClient)
  const { data: projects } = useBlockerProjects()
  const { data: teams = [] } = useTeamsQuery()

  return useMemo<LookupMap>(() => {
    const projectList = projects ?? []
    return {
      assignedToId: new Map<string, string>([
        ...users.map((u) => [u.id, `${u.firstName} ${u.lastName}`.trim()] as [string, string]),
        ...teams.map((t) => [`team:${t.id}`, t.name] as [string, string]),
      ]),
      projectId: new Map(projectList.map((p) => [p.id, p.name])),
    }
  }, [users, projects, teams])
}
