import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UseMutationOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { Project } from '@agencyos/types'
import type { createProjectSchema, updateProjectSchema } from '@agencyos/validation'
import type { z } from 'zod'

export type ProjectCreateInput = z.input<typeof createProjectSchema>
export type ProjectUpdateInput = z.input<typeof updateProjectSchema>

export interface ProjectWithExtras extends Project {
  deliverableProgress?: { total: number; completed: number }
}

export function useProjectsList(status: string, search: string) {
  return useQuery<ProjectWithExtras[]>({
    queryKey: ['projects', { status, search }],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (status !== 'ALL') params.status = status
      if (search) params.search = search
      const res = await api.get('/projects', { params })
      return res.data.data
    },
  })
}

export function useProject(id: string | undefined) {
  return useQuery<Project>({
    queryKey: ['projects', id],
    queryFn: async () => {
      const res = await api.get(`/projects/${id}`)
      return res.data.data
    },
    enabled: !!id,
  })
}

export function useDeleteProject(
  id: string | undefined,
  options?: UseMutationOptions<void, Error>,
) {
  return useMutation({
    mutationFn: async () => {
      await api.delete(`/projects/${id}`)
    },
    ...options,
  })
}

export function useCreateProject(options?: UseMutationOptions<Project, Error, ProjectCreateInput>) {
  return useMutation({
    mutationFn: async (data: ProjectCreateInput) => {
      const res = await api.post('/projects', data)
      return res.data.data as Project
    },
    ...options,
  })
}

export function useUpdateProject(
  projectId: string | undefined,
  options?: UseMutationOptions<void, Error, ProjectUpdateInput>,
) {
  return useMutation({
    mutationFn: async (data: ProjectUpdateInput) => {
      await api.put(`/projects/${projectId}`, data)
    },
    ...options,
  })
}

export function useAccountOptions(enabled: boolean) {
  return useQuery<{ id: string; name: string }[]>({
    queryKey: ['accounts', 'options'],
    queryFn: async () => {
      const res = await api.get('/accounts/options')
      return res.data.data
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  })
}

export function useQuickCreateAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { name: string; country: string; email?: string }) => {
      const res = await api.post('/accounts/quick-create', body)
      return res.data.data.account as { id: string; name: string }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['accounts'] }),
  })
}
