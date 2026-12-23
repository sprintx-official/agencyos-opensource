import { useAllUsers } from '@/shared/hooks/use-all-users'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { User } from '@agencyos/types'
import { shiftsApi, userShiftApi, type CreateShiftBody, type UpdateShiftBody } from '../api'

const KEYS = {
  active: ['shifts', 'active'] as const,
  admin: ['shifts', 'admin'] as const,
}

export function useActiveShifts(enabled = true) {
  return useQuery({ queryKey: KEYS.active, queryFn: shiftsApi.listActive, enabled })
}

export function useShiftsAdmin() {
  return useQuery({ queryKey: KEYS.admin, queryFn: shiftsApi.listAllAdmin })
}

export function useCreateShift() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateShiftBody) => shiftsApi.create(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.active })
      qc.invalidateQueries({ queryKey: KEYS.admin })
    },
  })
}

export function useUpdateShift() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateShiftBody }) => shiftsApi.update(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.active })
      qc.invalidateQueries({ queryKey: KEYS.admin })
    },
  })
}

export function useDeleteShift() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => shiftsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.active })
      qc.invalidateQueries({ queryKey: KEYS.admin })
    },
  })
}

export function useAssignUserShift() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, shiftId }: { userId: string; shiftId: string | null }) =>
      userShiftApi.assign(userId, shiftId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['users'] }),
        qc.invalidateQueries({ queryKey: KEYS.admin }),
        qc.invalidateQueries({ queryKey: ['employees', 'records'] }),
        qc.invalidateQueries({ queryKey: ['attendance'] }),
      ])
    },
  })
}

export function useShiftUsers(enabled: boolean) {
  return useAllUsers<User>({ enabled })
}
