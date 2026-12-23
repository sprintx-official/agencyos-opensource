import { useQuery } from '@tanstack/react-query'
import type { UserSummary, YearlyAttendanceDTO } from '@agencyos/types'
import { api } from '@/shared/lib/api'

export function useYearlyAttendance(year: number, userId?: string, enabled = true) {
  return useQuery<YearlyAttendanceDTO>({
    queryKey: ['attendance', 'year', year, userId ?? 'me'],
    queryFn: async () =>
      (await api.get('/attendance/year', { params: { year, userId } })).data.data,
    enabled,
    staleTime: 30_000,
  })
}

export function useYearlyRoster(enabled: boolean, trackedOnly = false) {
  return useQuery<UserSummary[]>({
    queryKey: ['users', 'yearly-roster'],
    select: (users) =>
      trackedOnly ? users.filter((user) => user.attendanceTracked !== false) : users,
    queryFn: async () => {
      const { data } = await api.get('/users')
      return sortYearlyRoster(data.data as UserSummary[])
    },
    enabled,
    staleTime: 60_000,
  })
}

export function sortYearlyRoster(users: UserSummary[]): UserSummary[] {
  return users
    .filter((user) => user.role !== 'CLIENT')
    .sort(
      (a, b) =>
        Number(a.status === 'INACTIVE') - Number(b.status === 'INACTIVE') ||
        `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`),
    )
}
