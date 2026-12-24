import { useAllUsers } from '@/shared/hooks/use-all-users'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { User } from '@agencyos/types'
import { api, extractErrorMessage } from '@/shared/lib/api'
import { useAssignUserShift } from '@/features/attendance/hooks/use-shifts'

export interface NamedOption {
  id: string
  name: string
}

interface ContactGrant {
  teamUserId: string
  teamUser: Pick<User, 'id' | 'firstName' | 'lastName' | 'avatarUrl' | 'role'>
}

export function useTeamUsers() {
  return useAllUsers<User>()
}

export function useDesignationSuggestions(enabled: boolean) {
  return useQuery<string[]>({
    queryKey: ['users', 'designations'],
    queryFn: async () => {
      const res = await api.get<{ data: string[] }>('/users/designations')
      return res.data.data
    },
    enabled,
    staleTime: 60_000,
  })
}

interface MemberChanges {
  profile: Record<string, string>
  role: string | null
  accessRoleId: string | null
  designation: { designation: string | null } | null
  shiftId: { value: string | null } | null
}

export function useUpdateMember(userId: string, onDone: () => void) {
  const queryClient = useQueryClient()
  const assignShift = useAssignUserShift()
  return useMutation({
    mutationFn: async ({ profile, role, accessRoleId, designation, shiftId }: MemberChanges) => {
      if (Object.keys(profile).length > 0) await api.put(`/users/${userId}`, profile)
      if (role) await api.patch(`/users/${userId}/role`, { role })
      if (accessRoleId) await api.put(`/access-roles/assignments/${userId}`, { accessRoleId })
      if (designation) await api.patch(`/users/${userId}/designation`, designation)
      if (shiftId) await assignShift.mutateAsync({ userId, shiftId: shiftId.value })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['users', 'designations'] })
      toast.success('Member updated')
      onDone()
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to update member')),
  })
}

export function useSetUserStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await api.patch(`/users/${id}/status`, { status })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('Status updated')
    },
    onError: () => toast.error('Failed to update status'),
  })
}

export function useSetUserPassword(userId: string, userName: string, onDone: () => void) {
  return useMutation({
    mutationFn: (password: string) => api.patch(`/users/${userId}/password`, { password }),
    onSuccess: () => {
      toast.success(`Password updated for ${userName}`)
      onDone()
    },
    onError: () => toast.error('Failed to set password'),
  })
}

export function useInviteUser(successMessage: string, onDone: () => void) {
  return useMutation({
    mutationFn: async (data: {
      email: string
      role: string
      accessRoleId?: string
      accountId?: string | null
      projectIds?: string[]
    }) => {
      await api.post('/users/invite', data)
    },
    onSuccess: () => {
      toast.success(successMessage)
      onDone()
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to send invite')),
  })
}

export function useInviteAccountOptions(search: string, enabled: boolean) {
  return useQuery({
    queryKey: ['accounts-for-client-invite', search],
    enabled,
    queryFn: async () => {
      const res = await api.get<{ data: NamedOption[] }>('/accounts', {
        params: { search: search || undefined, limit: 25 },
      })
      return res.data.data
    },
  })
}

export function useAccountProjects(accountId: string | null) {
  return useQuery({
    queryKey: ['projects-for-account', accountId],
    enabled: !!accountId,
    queryFn: async () => {
      const res = await api.get<{ data: NamedOption[] }>('/projects', { params: { accountId } })
      const data = res.data.data
      if (!Array.isArray(data)) throw new Error('Malformed /projects response')
      return data
    },
  })
}

export function useClientProjectIds(userId: string) {
  return useQuery({
    queryKey: ['client-current-projects', userId],
    queryFn: async () => {
      const res = await api.get<{ data: { projectIds: string[] } }>(
        `/users/${userId}/client-projects`,
      )
      return res.data.data.projectIds
    },
  })
}

export function useSaveClientProjects(userId: string, onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (projectIds: string[]) => {
      await api.put(`/users/${userId}/client-projects`, { projectIds })
    },
    onSuccess: () => {
      toast.success('Projects updated')
      queryClient.invalidateQueries({ queryKey: ['client-current-projects', userId] })
      onDone()
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to update')),
  })
}

export function useClientChatContacts(clientUserId: string) {
  return useQuery<ContactGrant[]>({
    queryKey: ['client-chat-contacts', clientUserId],
    queryFn: async () =>
      (await api.get<{ data: ContactGrant[] }>(`/client-chat/contacts/${clientUserId}`)).data.data,
  })
}

export function useUpdateClientChatContact(clientUserId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ teamUserId, enabled }: { teamUserId: string; enabled: boolean }) => {
      if (enabled) {
        await api.post('/client-chat/contacts', { clientUserId, teamUserId })
      } else {
        await api.delete(`/client-chat/contacts/${clientUserId}/${teamUserId}`)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-chat-contacts', clientUserId] })
      toast.success('Chat contacts updated')
    },
    onError: (error) => toast.error(extractErrorMessage(error, 'Failed to update chat contacts')),
  })
}
