import { useQuery } from '@tanstack/react-query'
import {
  fetchAccountContacts,
  fetchMeetingClients,
  fetchMeetingProjects,
  fetchMeetingUsers,
} from '../api'

const FIVE_MINUTES = 5 * 60 * 1000

export function useMeetingUsers(enabled = true) {
  return useQuery({
    queryKey: ['users'],
    queryFn: fetchMeetingUsers,
    enabled,
    select: (users) => users.filter((user) => user.role !== 'CLIENT'),
  })
}

export function useMeetingClients(enabled = true) {
  return useQuery({
    queryKey: ['accounts', 'options'],
    queryFn: fetchMeetingClients,
    enabled,
    staleTime: FIVE_MINUTES,
  })
}

export function useMeetingProjects(enabled = true) {
  return useQuery({
    queryKey: ['projects', 'options'],
    queryFn: fetchMeetingProjects,
    enabled,
    staleTime: FIVE_MINUTES,
  })
}

export function useMeetingContacts(accountId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ['account-contacts', accountId],
    queryFn: () => fetchAccountContacts(accountId as string),
    enabled: enabled && Boolean(accountId),
  })
}
