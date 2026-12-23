import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { CredentialInfo, CredentialType, ShareLevel } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import type { VaultScope } from './use-vault-environments'

const CREDENTIALS_KEY = (scope: VaultScope) =>
  ['vault', 'credentials', scope.accountId, scope.projectId ?? '__account__'] as const

export function useScopeCredentials(scope: VaultScope) {
  return useQuery<CredentialInfo[]>({
    queryKey: CREDENTIALS_KEY(scope),
    queryFn: async () => {
      const params = new URLSearchParams({ accountId: scope.accountId })
      if (scope.projectId) params.set('projectId', scope.projectId)
      const res = await api.get(`/credentials?${params.toString()}`)
      return res.data.data
    },
  })
}

function useInvalidate(scope: VaultScope) {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: CREDENTIALS_KEY(scope) })
    qc.invalidateQueries({ queryKey: ['vault', 'environments'] })
  }
}

interface CredentialPayload {
  environmentId: string
  label: string
  type: CredentialType
  value: Record<string, string | null>
  source?: string
  restricted?: boolean
}

export function useCreateCredential(scope: VaultScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: async (input: CredentialPayload) => {
      await api.post('/credentials', {
        accountId: scope.accountId,
        projectId: scope.projectId || undefined,
        ...input,
      })
    },
    onSuccess: () => {
      invalidate()
      toast.success('Credential saved')
    },
    onError: () => toast.error('Failed to save credential'),
  })
}

export function useUpdateCredential(scope: VaultScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: async (input: { id: string } & Partial<CredentialPayload>) => {
      const { id, ...patch } = input
      await api.patch(`/credentials/${id}`, patch)
    },
    onSuccess: () => {
      invalidate()
      toast.success('Credential updated')
    },
    onError: () => toast.error('Failed to update credential'),
  })
}

export function useDeleteCredential(scope: VaultScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/credentials/${id}`)
    },
    onSuccess: () => {
      invalidate()
      toast.success('Credential deleted')
    },
    onError: () => toast.error('Failed to delete credential'),
  })
}

export function useSetCredentialRestricted(scope: VaultScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: async (input: { id: string; restricted: boolean }) => {
      await api.patch(`/credentials/${input.id}`, { restricted: input.restricted })
    },
    onSuccess: () => invalidate(),
    onError: () => toast.error('Failed to update visibility'),
  })
}

export function useAddCredentialShare(scope: VaultScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: async (input: { credentialId: string; userId: string; level: ShareLevel }) => {
      await api.post(`/credentials/${input.credentialId}/shares`, {
        userId: input.userId,
        level: input.level,
      })
    },
    onSuccess: () => invalidate(),
    onError: () => toast.error('Failed to share credential'),
  })
}

export function useUpdateCredentialShare(scope: VaultScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: async (input: { credentialId: string; userId: string; level: ShareLevel }) => {
      await api.patch(`/credentials/${input.credentialId}/shares/${input.userId}`, {
        level: input.level,
      })
    },
    onSuccess: () => invalidate(),
    onError: () => toast.error('Failed to update share'),
  })
}

export function useRemoveCredentialShare(scope: VaultScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: async (input: { credentialId: string; userId: string }) => {
      await api.delete(`/credentials/${input.credentialId}/shares/${input.userId}`)
    },
    onSuccess: () => invalidate(),
    onError: () => toast.error('Failed to remove share'),
  })
}
