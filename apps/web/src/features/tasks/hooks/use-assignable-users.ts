import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { ProjectMemberInfo, UserInfo } from '@agencyos/types'
import { useAllUsers } from '@/shared/hooks/use-all-users'
import { useAuthStore } from '@/shared/lib/auth'
import { fetchProjectMembers } from '../api'
import { useProjectOptionsQuery } from './use-task-queries'

// With a project only its members are assignable; without one, all agency people. Clients never.
export function useAssignableUsers(
  projectId?: string | null,
  options?: { enabled?: boolean },
): UserInfo[] {
  const enabled = options?.enabled ?? true
  const { data: users = [] } = useAllUsers<UserInfo>({ enabled, staleTime: 5 * 60 * 1000 })

  // Builders and HR can read members only of their own projects, yet may see tasks from others.
  const role = useAuthStore((s) => s.user?.role)
  const ownProjectsOnly = role === 'BUILDER' || role === 'HR'
  const { data: ownProjects } = useProjectOptionsQuery(
    enabled && ownProjectsOnly && Boolean(projectId),
  )
  const canReadMembers =
    !ownProjectsOnly || Boolean(ownProjects?.some((project) => project.id === projectId))

  const { data: members = [] } = useQuery<ProjectMemberInfo[]>({
    queryKey: ['projects', projectId, 'members'],
    enabled: enabled && Boolean(projectId) && canReadMembers,
    queryFn: () => fetchProjectMembers(projectId as string),
  })

  return useMemo(() => {
    const assignable = users.filter((user) => user.status === 'ACTIVE' && user.role !== 'CLIENT')
    if (!projectId) return assignable

    const memberIds = new Set(
      members.filter((member) => member.role !== 'CLIENT').map((member) => member.userId),
    )
    return assignable.filter((user) => memberIds.has(user.id))
  }, [users, members, projectId])
}
