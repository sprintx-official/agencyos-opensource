import { useMutation, useQuery } from '@tanstack/react-query'
import type { UseMutationOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { ChatMemberAccess, ProjectMemberInfo, ProjectMemberRole } from '@agencyos/types'

export interface ChatAccessEntry {
  userId: string
  access: ChatMemberAccess
}

export function useProjectMembers(projectId: string, enabled: boolean) {
  return useQuery<ProjectMemberInfo[]>({
    queryKey: ['projects', projectId, 'members'],
    enabled,
    queryFn: async () => (await api.get(`/projects/${projectId}/members`)).data.data,
  })
}

export function useProjectChatAccess(projectId: string, enabled: boolean) {
  return useQuery<ChatAccessEntry[]>({
    queryKey: ['chat-members', 'project', projectId],
    enabled,
    queryFn: async () => (await api.get(`/projects/${projectId}/chat/members`)).data.data,
  })
}

export function useAddProjectMember(
  projectId: string,
  options?: UseMutationOptions<void, Error, { userId: string; role: ProjectMemberRole }>,
) {
  return useMutation({
    mutationFn: async (body: { userId: string; role: ProjectMemberRole }) => {
      await api.post(`/projects/${projectId}/members`, body)
    },
    ...options,
  })
}

export function useUpdateProjectMemberRole(
  projectId: string,
  options?: UseMutationOptions<void, Error, { memberId: string; role: ProjectMemberRole }>,
) {
  return useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: ProjectMemberRole }) => {
      await api.patch(`/projects/${projectId}/members/${memberId}`, { role })
    },
    ...options,
  })
}

export function useRemoveProjectMember(
  projectId: string,
  options?: UseMutationOptions<void, Error, string>,
) {
  return useMutation({
    mutationFn: async (memberId: string) => {
      await api.delete(`/projects/${projectId}/members/${memberId}`)
    },
    ...options,
  })
}
