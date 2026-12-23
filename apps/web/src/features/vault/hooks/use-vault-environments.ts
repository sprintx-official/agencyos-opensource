import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type {
  EnvKind,
  Project,
  ProjectMemberInfo,
  ShareLevel,
  VaultEnvironmentInfo,
} from '@agencyos/types'
import { api } from '@/shared/lib/api'

export interface VaultScope {
  accountId: string
  projectId: string | null
}

const ENVIRONMENTS_KEY = (scope: VaultScope) =>
  ['vault', 'environments', scope.accountId, scope.projectId ?? '__account__'] as const

export function useVaultEnvironments(scope: VaultScope) {
  return useQuery<VaultEnvironmentInfo[]>({
    queryKey: ENVIRONMENTS_KEY(scope),
    queryFn: async () => {
      const params = new URLSearchParams({ accountId: scope.accountId })
      if (scope.projectId) params.set('projectId', scope.projectId)
      else params.set('projectId', 'null')
      const res = await api.get(`/vault/environments?${params.toString()}`)
      return res.data.data
    },
  })
}

export function useCreateEnvironment(scope: VaultScope) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      name: string
      kind?: EnvKind
      description?: string
      shareWithAllMembers?: boolean
    }) => {
      const res = await api.post('/vault/environments', {
        accountId: scope.accountId,
        projectId: scope.projectId || undefined,
        ...input,
      })
      return res.data.data as VaultEnvironmentInfo
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ENVIRONMENTS_KEY(scope) })
      toast.success('Environment created')
    },
    onError: () => toast.error('Failed to create environment'),
  })
}

export function useUpdateEnvironment(scope: VaultScope) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      name?: string
      kind?: EnvKind
      description?: string | null
      shareWithAllMembers?: boolean
    }) => {
      const { id, ...patch } = input
      const res = await api.patch(`/vault/environments/${id}`, patch)
      return res.data.data as VaultEnvironmentInfo
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ENVIRONMENTS_KEY(scope) })
      toast.success('Environment updated')
    },
    onError: () => toast.error('Failed to update environment'),
  })
}

export function useDeleteEnvironment(scope: VaultScope) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/vault/environments/${id}`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ENVIRONMENTS_KEY(scope) })
      qc.invalidateQueries({ queryKey: ['vault', 'credentials'] })
      toast.success('Environment deleted')
    },
    onError: () => toast.error('Failed to delete environment'),
  })
}

export function useAddShare(scope: VaultScope) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { envId: string; userId: string; level: ShareLevel }) => {
      const res = await api.post(`/vault/environments/${input.envId}/shares`, {
        userId: input.userId,
        level: input.level,
      })
      return res.data.data as VaultEnvironmentInfo
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ENVIRONMENTS_KEY(scope) })
    },
    onError: () => toast.error('Failed to share environment'),
  })
}

export function useUpdateShare(scope: VaultScope) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { envId: string; userId: string; level: ShareLevel }) => {
      const res = await api.patch(`/vault/environments/${input.envId}/shares/${input.userId}`, {
        level: input.level,
      })
      return res.data.data as VaultEnvironmentInfo
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ENVIRONMENTS_KEY(scope) })
    },
    onError: () => toast.error('Failed to update share'),
  })
}

export function useRemoveShare(scope: VaultScope) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { envId: string; userId: string }) => {
      await api.delete(`/vault/environments/${input.envId}/shares/${input.userId}`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ENVIRONMENTS_KEY(scope) })
    },
    onError: () => toast.error('Failed to remove share'),
  })
}

export function useVaultProject(projectId: string | null | undefined) {
  return useQuery<Project>({
    queryKey: ['projects', projectId],
    enabled: !!projectId,
    queryFn: async () => (await api.get(`/projects/${projectId}`)).data.data,
  })
}

export function useVaultProjectMemberIds(projectId: string | null | undefined) {
  return useQuery({
    queryKey: ['projects', projectId, 'members'],
    enabled: !!projectId,
    retry: false,
    queryFn: async () =>
      (await api.get<{ data: ProjectMemberInfo[] }>(`/projects/${projectId}/members`)).data.data,
    select: (members) => members.map((m) => m.userId),
  })
}
