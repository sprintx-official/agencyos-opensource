import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AccessRole, AccessRoleEvent } from '@agencyos/types'
import type { AccessRoleInput, DeleteAccessRoleInput } from '@agencyos/validation'
import { api, extractErrorMessage } from '@/shared/lib/api'

const KEY = ['access-roles']

export function useAccessRoles(enabled = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await api.get<{ data: AccessRole[] }>('/access-roles')).data.data,
    enabled,
  })
}

export function useAccessHistory() {
  return useQuery({
    queryKey: [...KEY, 'history'],
    queryFn: async () =>
      (await api.get<{ data: AccessRoleEvent[] }>('/access-roles/history')).data.data,
  })
}

function useRoleMutation<T>(
  run: (input: T) => Promise<unknown>,
  success: string,
  failure: string,
  onDone: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY })
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(success)
      onDone()
    },
    onError: (error) => toast.error(extractErrorMessage(error, failure)),
  })
}

export const useSaveAccessRole = (id: string | undefined, onDone: () => void) =>
  useRoleMutation(
    (input: AccessRoleInput) =>
      id ? api.put(`/access-roles/${id}`, input) : api.post('/access-roles', input),
    id ? 'Role updated' : 'Role created',
    'Failed to save role',
    onDone,
  )

export const useDeleteAccessRole = (id: string, onDone: () => void) =>
  useRoleMutation(
    (input: DeleteAccessRoleInput) => api.delete(`/access-roles/${id}`, { data: input }),
    'Role deleted',
    'Failed to delete role',
    onDone,
  )
