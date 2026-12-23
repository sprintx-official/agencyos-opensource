import { canListDeliverables } from '@/shared/lib/role-access'
import { useAuthStore } from '@/shared/lib/auth'
import { useQuery } from '@tanstack/react-query'
import { fetchProjectDeliverables } from '../api'

interface DeliverableOption {
  id: string
  name: string
}

export function useDeliverableOptions(projectId?: string | null): DeliverableOption[] {
  const role = useAuthStore((s) => s.user?.role)
  const { data = [] } = useQuery<DeliverableOption[]>({
    queryKey: ['deliverables', projectId],
    enabled: Boolean(projectId) && canListDeliverables(role),
    staleTime: 5 * 60 * 1000,
    queryFn: () => fetchProjectDeliverables(projectId as string),
  })

  return data
}
