import { useQuery } from '@tanstack/react-query'
import { fetchDashboard } from './api'

export function useExtractionFailures(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ['file-intelligence-dashboard'],
    queryFn: fetchDashboard,
    enabled,
    staleTime: 60_000,
    refetchInterval: 60_000,
  })
  return (data?.recentFailures.length ?? 0) > 0
}
