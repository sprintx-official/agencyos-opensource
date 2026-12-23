import { useAllUsers as useSharedAllUsers } from '@/shared/hooks/use-all-users'
import { useMutation, useQuery, type UseMutationOptions } from '@tanstack/react-query'
import type { AxiosError } from 'axios'
import { api } from '@/shared/lib/api'
import type {
  Account,
  AccountActivityEntry,
  FileInfo,
  FileListResponse,
  OpportunityInfo,
  User,
} from '@agencyos/types'
import type { ConversationInfo } from '@/features/conversations/types'

export type ApiError = AxiosError<{ error?: { message?: string } }>

type MutationOpts<V, C = unknown> = Omit<UseMutationOptions<unknown, ApiError, V, C>, 'mutationFn'>

export function useAccountDetail(id: string | undefined) {
  return useQuery<Account>({
    queryKey: ['accounts', id],
    queryFn: async () => (await api.get(`/accounts/${id}`)).data.data,
    enabled: !!id,
  })
}

export function useAccountProjects<T>(accountId: string) {
  return useQuery<T[]>({
    queryKey: ['accounts', accountId, 'projects'],
    queryFn: async () => (await api.get(`/accounts/${accountId}/projects`)).data.data,
  })
}

export function useAccountOpportunities<T>(accountId: string, staleTime?: number) {
  return useQuery<T[]>({
    queryKey: ['accounts', accountId, 'opportunities'],
    queryFn: async () => (await api.get(`/accounts/${accountId}/opportunities`)).data.data,
    staleTime,
  })
}

export function useOpportunityDetail(openId: string | null) {
  return useQuery<OpportunityInfo>({
    queryKey: ['opportunities', openId],
    queryFn: async () => (await api.get(`/opportunities/${openId}`)).data.data,
    enabled: !!openId,
  })
}

export function useAccountConversations(accountId: string) {
  return useQuery<ConversationInfo[]>({
    queryKey: ['conversations', { accountId }],
    queryFn: async () =>
      (await api.get('/import/conversations', { params: { accountId } })).data.data,
  })
}

export function useAccountContacts(accountId: string) {
  return useQuery({
    queryKey: ['account-contacts', accountId],
    queryFn: async () => (await api.get(`/accounts/${accountId}/contacts`)).data.data,
  })
}

export function useAccountActivityPage(accountId: string, page: number) {
  return useQuery({
    queryKey: ['account-activity', accountId, page],
    queryFn: async () =>
      (await api.get(`/accounts/${accountId}/activity?page=${page}&limit=10`)).data as {
        data: AccountActivityEntry[]
        pagination?: { page: number; totalPages: number }
      },
  })
}

export function useAccountSidebarActivity<T>(accountId: string) {
  return useQuery<{ data: T[] }>({
    queryKey: ['activity', { entityType: 'CLIENT', entityId: accountId }],
    queryFn: async () =>
      (
        await api.get('/activity', {
          params: { entityType: 'CLIENT', entityId: accountId, limit: 20 },
        })
      ).data,
    staleTime: 60_000,
  })
}

export function useAllUsers() {
  return useSharedAllUsers<User>()
}

export function useBdUsers(enabled: boolean) {
  return useQuery<User[]>({
    queryKey: ['users', 'bd'],
    queryFn: async () =>
      (
        await api.get('/users', {
          params: { role: ['BD', 'BD_MANAGER'] },
          paramsSerializer: { indexes: null },
        })
      ).data.data,
    enabled,
  })
}

export function useAccountFiles(
  keyParams: Record<string, unknown>,
  params: Record<string, string | number>,
) {
  return useQuery<FileListResponse & { data: FileInfo[] }>({
    queryKey: ['files', keyParams],
    queryFn: async () => (await api.get('/files', { params })).data,
  })
}

export function useFileDownloadUrl() {
  return useMutation<string, ApiError, string>({
    mutationFn: async (fileId) =>
      (await api.get(`/files/${fileId}/download`)).data.data.downloadUrl,
  })
}

export function useCreateAccount<T = unknown>(options?: MutationOpts<T>) {
  return useMutation<unknown, ApiError, T>({
    ...options,
    mutationFn: async (data) => (await api.post('/accounts', data)).data,
  })
}

export function useUpdateAccount<C = unknown>(
  options?: MutationOpts<{ id: string; data: Record<string, unknown> }, C>,
) {
  return useMutation<unknown, ApiError, { id: string; data: Record<string, unknown> }, C>({
    ...options,
    mutationFn: async ({ id, data }) => {
      await api.put(`/accounts/${id}`, data)
    },
  })
}

export function useUpdateAccountFields(
  accountId: string,
  options?: MutationOpts<Record<string, unknown>>,
) {
  return useMutation<unknown, ApiError, Record<string, unknown>>({
    ...options,
    mutationFn: async (data) => {
      await api.put(`/accounts/${accountId}`, data)
    },
  })
}

export function useDeleteAccount(options?: MutationOpts<string>) {
  return useMutation<unknown, ApiError, string>({
    ...options,
    mutationFn: async (id) => {
      await api.delete(`/accounts/${id}`)
    },
  })
}

export function useSaveContact(
  accountId: string,
  contactId: string | undefined,
  options?: MutationOpts<object>,
) {
  return useMutation<unknown, ApiError, object>({
    ...options,
    mutationFn: async (data) =>
      contactId
        ? api.put(`/accounts/${accountId}/contacts/${contactId}`, data)
        : api.post(`/accounts/${accountId}/contacts`, data),
  })
}

export function useDeleteContact(accountId: string, options?: MutationOpts<string>) {
  return useMutation<unknown, ApiError, string>({
    ...options,
    mutationFn: async (contactId) => {
      await api.delete(`/accounts/${accountId}/contacts/${contactId}`)
    },
  })
}

export function useAddAssignments(accountId: string, options?: MutationOpts<string[]>) {
  return useMutation<unknown, ApiError, string[]>({
    ...options,
    mutationFn: async (userIds) => {
      await Promise.all(
        userIds.map((userId) => api.post(`/accounts/${accountId}/assignments`, { userId })),
      )
    },
  })
}

export function useRemoveAssignment(accountId: string, options?: MutationOpts<string>) {
  return useMutation<unknown, ApiError, string>({
    ...options,
    mutationFn: async (userId) => {
      await api.delete(`/accounts/${accountId}/assignments/${userId}`)
    },
  })
}

export function useLogTouch<V extends { kind: string; note?: string | null }>(
  accountId: string,
  options?: MutationOpts<V>,
) {
  return useMutation<unknown, ApiError, V>({
    ...options,
    mutationFn: async (vars) => {
      await api.post(`/accounts/${accountId}/touches`, vars)
    },
  })
}

export function useSetNextStep(
  accountId: string,
  options?: MutationOpts<{ text: string | null; dueAt: string | null }>,
) {
  return useMutation<unknown, ApiError, { text: string | null; dueAt: string | null }>({
    ...options,
    mutationFn: async (body) => {
      await api.patch(`/accounts/${accountId}/next-step`, body)
    },
  })
}

export function useBulkStatus(ids: string[], options?: MutationOpts<string>) {
  return useMutation<unknown, ApiError, string>({
    ...options,
    mutationFn: (status) => api.patch('/accounts/bulk/status', { ids, status }),
  })
}

export function useBulkAssign(ids: string[], options?: MutationOpts<string>) {
  return useMutation<unknown, ApiError, string>({
    ...options,
    mutationFn: (userId) => api.patch('/accounts/bulk/assign', { ids, userId }),
  })
}

export function useBulkTag(ids: string[], options?: MutationOpts<string>) {
  return useMutation<unknown, ApiError, string>({
    ...options,
    mutationFn: (tagId) => api.patch('/accounts/bulk/tag', { ids, tagId }),
  })
}

export function useBulkDelete(ids: string[], options?: MutationOpts<void>) {
  return useMutation<unknown, ApiError, void>({
    ...options,
    mutationFn: () => api.delete('/accounts/bulk', { data: { ids } }),
  })
}

export function useUpdateOpportunity(
  options?: MutationOpts<{ id: string; data: Record<string, unknown> }>,
) {
  return useMutation<unknown, ApiError, { id: string; data: Record<string, unknown> }>({
    ...options,
    mutationFn: async ({ id, data }) => {
      await api.put(`/opportunities/${id}`, data)
    },
  })
}

export function useSetOpportunityStatus<
  V extends { id: string; status: string; lostReason?: string | null; lostNote?: string | null },
>(options?: MutationOpts<V>) {
  return useMutation<unknown, ApiError, V>({
    ...options,
    mutationFn: async ({ id, status, lostReason, lostNote }) => {
      await api.patch(`/opportunities/${id}/status`, { status, lostReason, lostNote })
    },
  })
}

export function useDeleteOpportunity(options?: MutationOpts<string>) {
  return useMutation<unknown, ApiError, string>({
    ...options,
    mutationFn: async (id) => {
      await api.delete(`/opportunities/${id}`)
    },
  })
}
