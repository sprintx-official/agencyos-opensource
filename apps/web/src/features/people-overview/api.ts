import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { PeopleDayDetailDTO, PeopleOverviewDTO } from '@agencyos/types'

export function usePeopleOverview(from: string, to: string) {
  return useQuery<PeopleOverviewDTO>({
    queryKey: ['people-overview', from, to],
    queryFn: async () => {
      const { data } = await api.get('/people-overview', { params: { from, to } })
      return data.data
    },
    staleTime: 30_000,
  })
}

export function usePeopleDay(userId: string | null, date: string | null) {
  return useQuery<PeopleDayDetailDTO>({
    enabled: !!userId && !!date,
    queryKey: ['people-overview', 'day', userId, date],
    queryFn: async () => {
      const { data } = await api.get('/people-overview/day', { params: { userId, date } })
      return data.data
    },
    staleTime: 30_000,
  })
}
