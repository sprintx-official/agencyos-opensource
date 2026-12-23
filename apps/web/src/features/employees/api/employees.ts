import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { EmployeeCreateInput, EmployeeRecord } from '../types'

const employeeKeys = { all: () => ['employees', 'records'] as const }
const data = <T>(response: { data: { data: T } }) => response.data.data

export const useEmployees = () =>
  useQuery({
    queryKey: employeeKeys.all(),
    queryFn: async () => data<EmployeeRecord[]>(await api.get('/employees')),
  })

function useEmployeeRefresh() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: employeeKeys.all() })
    void queryClient.invalidateQueries({ queryKey: ['users', 'active'] })
  }
}

export function useCreateEmployee() {
  const refresh = useEmployeeRefresh()
  return useMutation({
    mutationFn: (input: EmployeeCreateInput) => api.post('/employees', input),
    onSuccess: refresh,
  })
}

export function useUpdateEmployee(userId: string) {
  const refresh = useEmployeeRefresh()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => api.patch(`/employees/${userId}`, input),
    onSuccess: refresh,
  })
}

export function useDeleteEmployee(userId: string) {
  const refresh = useEmployeeRefresh()
  return useMutation({
    mutationFn: () => api.delete(`/employees/${userId}`),
    onSuccess: refresh,
  })
}
