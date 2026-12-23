import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { LookupMap } from '@/shared/components/filter'
import { useProjectOptions, useAssignableUsers } from '@/features/projects/deliverables-list/meta'

interface NamedOption {
  id: string
  name: string
}

export function useDeliverableListFilterLookups(): LookupMap {
  const { data: users = [] } = useAssignableUsers()
  const { data: projects = [] } = useProjectOptions()
  const { data: accounts = [] } = useQuery<NamedOption[]>({
    queryKey: ['accounts', 'options'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/accounts/options')
      return res.data.data
    },
  })
  const { data: channels = [] } = useQuery<NamedOption[]>({
    queryKey: ['sales-channels', 'select-options'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/sales-channels', { params: { limit: 200 } })
      return res.data.data ?? res.data
    },
  })

  return useMemo<LookupMap>(
    () => ({
      assignee: new Map(users.map((u) => [u.id, `${u.firstName} ${u.lastName}`.trim()])),
      project: new Map(projects.map((p) => [p.id, p.name])),
      account: new Map(accounts.map((a) => [a.id, a.name])),
      salesChannel: new Map(channels.map((c) => [c.id, c.name])),
    }),
    [users, projects, accounts, channels],
  )
}
