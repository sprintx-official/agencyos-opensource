import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'

export function useUserProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ['user-profile', userId],
    queryFn: () => api.get(`/users/${userId}`),
    enabled: !!userId,
  })
}

function setAuthAvatar(nextUrl: string | null) {
  const current = useAuthStore.getState()
  if (!current.user || !current.accessToken) return
  current.setAuth(current.accessToken, { ...current.user, avatarUrl: nextUrl })
}

export function useUploadAvatar(userId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData()
      formData.append('avatar', file)
      return api.post(`/users/${userId}/avatar`, formData)
    },
    onSuccess: (res) => {
      setAuthAvatar(res?.data?.data?.avatarUrl ?? null)
      queryClient.invalidateQueries({ queryKey: ['user-profile', userId] })
      toast.success('Profile picture updated')
    },
    onError: () => toast.error('Failed to upload picture'),
  })
}

export function useRemoveAvatar(userId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.delete(`/users/${userId}/avatar`),
    onSuccess: () => {
      setAuthAvatar(null)
      queryClient.invalidateQueries({ queryKey: ['user-profile', userId] })
      toast.success('Profile picture removed')
    },
    onError: () => toast.error('Failed to remove picture'),
  })
}

interface ProfileForm {
  firstName: string
  lastName: string
  phone: string
}

export function useUpdateProfile(userId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (form: ProfileForm) => api.put(`/users/${userId}`, form),
    onSuccess: (_res, form) => {
      queryClient.invalidateQueries({ queryKey: ['user-profile', userId] })
      toast.success('Profile updated')
      const current = useAuthStore.getState()
      if (current.user && current.accessToken) {
        current.setAuth(current.accessToken, {
          ...current.user,
          firstName: form.firstName,
          lastName: form.lastName,
        })
      }
    },
    onError: () => toast.error('Failed to update profile'),
  })
}

interface PasswordForm {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export function useChangePassword(onDone: () => void) {
  return useMutation({
    mutationFn: (form: PasswordForm) => api.post('/auth/change-password', form),
    onSuccess: () => {
      toast.success('Password changed successfully')
      onDone()
    },
    onError: (err: unknown) => {
      const code = (err as { response?: { data?: { error?: { code?: string } } } })?.response?.data
        ?.error?.code
      if (code === 'INVALID_PASSWORD') toast.error('Current password is incorrect')
      else toast.error(extractErrorMessage(err, 'Failed to change password'))
    },
  })
}
