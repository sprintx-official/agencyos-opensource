import { customRoleAllows } from '@/shared/lib/access'
import { canListAccounts } from '@/shared/lib/role-access'
import { useAuthStore } from '@/shared/lib/auth'
import { useAllUsers } from '@/shared/hooks/use-all-users'
import { useQuery } from '@tanstack/react-query'
import type { ProjectMemberInfo, User } from '@agencyos/types'
import { api } from '@/shared/lib/api'

export interface DocProjectOption {
  id: string
  name: string
  accountId: string
}

export interface DocAccountOption {
  id: string
  name: string
}

export function useDocUsers(enabled = true, staleTime?: number) {
  return useAllUsers<User>({ enabled, staleTime })
}

export function useDocAccountOptions() {
  return useQuery<DocAccountOption[]>({
    queryKey: ['accounts', 'options'],
    queryFn: async () => (await api.get('/accounts/options')).data.data,
    staleTime: 5 * 60 * 1000,
  })
}

export function useDocProjects(enabled = true) {
  return useQuery<DocProjectOption[]>({
    queryKey: ['projects-list'],
    queryFn: async () => (await api.get('/projects', { params: { limit: 100 } })).data.data,
    enabled: enabled && customRoleAllows('/projects'),
  })
}

// Only some roles can list accounts; the rest still pick projects.
export function useDocAccountsList(enabled = true) {
  const role = useAuthStore((s) => s.user?.role)
  return useQuery<DocAccountOption[]>({
    queryKey: ['accounts-list', { limit: 100 }],
    queryFn: () => api.get('/accounts', { params: { limit: 100 } }).then((r) => r.data.data),
    enabled: enabled && canListAccounts(role),
    retry: false,
  })
}

export function useProjectMemberIds(projectId: string | null | undefined) {
  return useQuery({
    queryKey: ['projects', projectId, 'members'],
    enabled: !!projectId,
    retry: false,
    queryFn: async () =>
      (await api.get<{ data: ProjectMemberInfo[] }>(`/projects/${projectId}/members`)).data.data,
    select: (members) => members.map((m) => m.userId),
  })
}
