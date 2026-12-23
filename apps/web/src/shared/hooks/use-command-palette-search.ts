import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { canListAccounts } from '@/shared/lib/role-access'
import type { ResultItem } from '@/shared/components/command-palette-items'
import { useDebounce } from './use-debounce'

const EMPTY: ResultItem[] = []

async function searchEntities(query: string, includeAccounts: boolean) {
  const [accountsRes, projectsRes] = await Promise.all([
    includeAccounts ? api.get('/accounts', { params: { search: query } }) : { data: { data: [] } },
    api.get('/projects', { params: { search: query } }),
  ])
  const accounts: ResultItem[] = accountsRes.data.data.map((c: { id: string; name: string }) => ({
    label: c.name,
    path: `/accounts/${c.id}`,
    type: 'Account',
    icon: 'account' as const,
  }))
  const projects: ResultItem[] = projectsRes.data.data.map(
    (p: { id: string; name: string; account?: { name: string } }) => ({
      label: p.name,
      subtitle: p.account?.name,
      path: `/projects/${p.id}`,
      type: 'Project',
      icon: 'project' as const,
    }),
  )
  return { accounts, projects }
}

export function useCommandPaletteSearch(query: string) {
  const debounced = useDebounce(query, 300)
  const role = useAuthStore((s) => s.user?.role)
  const includeAccounts = canListAccounts(role)
  const { data } = useQuery({
    queryKey: ['command-palette-search', debounced, includeAccounts],
    queryFn: () => searchEntities(debounced, includeAccounts),
    enabled: !!query && !!debounced,
    retry: false,
    placeholderData: keepPreviousData,
  })
  return {
    accounts: query && data ? data.accounts : EMPTY,
    projects: query && data ? data.projects : EMPTY,
  }
}
