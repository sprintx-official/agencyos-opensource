import { useMutation } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

export function useLogin() {
  return useMutation({ mutationFn: (data: unknown) => api.post('/auth/login', data) })
}

export function useForgotPassword() {
  return useMutation({ mutationFn: (data: unknown) => api.post('/auth/forgot-password', data) })
}

export function useResetPassword() {
  return useMutation({ mutationFn: (data: unknown) => api.post('/auth/reset-password', data) })
}

export function useSetupPassword() {
  return useMutation({ mutationFn: (data: unknown) => api.post('/auth/setup-password', data) })
}
