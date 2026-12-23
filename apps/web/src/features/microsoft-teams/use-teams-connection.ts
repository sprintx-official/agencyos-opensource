import { useAuthStore } from '@/shared/lib/auth'
import { useQuery } from '@tanstack/react-query'
import type { TeamsConnectionStatus } from '@agencyos/types'
import { fetchTeamsConnection } from './api'

export function useTeamsConnection() {
  const userId = useAuthStore((state) => state.user?.id)
  return useQuery<TeamsConnectionStatus>({
    queryKey: ['microsoft-teams', 'connection', userId],
    queryFn: fetchTeamsConnection,
    retry: false,
  })
}
