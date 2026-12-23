import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

export type EmployeeOptionKind = 'DEPARTMENT' | 'DESIGNATION'
export type EmployeeOption = { kind: EmployeeOptionKind; name: string }

const key = ['employees', 'settings', 'options'] as const

export function useEmployeeOptions() {
  return useQuery<EmployeeOption[]>({
    queryKey: key,
    queryFn: async () => (await api.get('/employees/settings/options')).data.data,
    staleTime: 30_000,
  })
}

export function useSaveEmployeeOption() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (option: EmployeeOption & { active: boolean }) =>
      api.put('/employees/settings/options', option),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}
