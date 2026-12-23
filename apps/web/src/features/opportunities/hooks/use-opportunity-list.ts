import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { OpportunityPage } from '../types'
import type { OpportunitiesFilter } from './use-opportunity-filters'

// Pipeline list statuses; INBOX and ARCHIVED have their own tabs.
const LIST_STATUSES = [
  'NEW',
  'PURSUING',
  'IN_PROGRESS',
  'APPLIED',
  'INTERVIEWING',
  'WON',
  'LOST',
  'SKIPPED',
] as const

export type ListSortField =
  | 'createdAt'
  | 'updatedAt'
  | 'postedAt'
  | 'title'
  | 'status'
  | 'type'
  | 'platform'
  | 'budget'
  | 'subcategory'

export type ListSortOrder = 'asc' | 'desc'

interface Args {
  filter: OpportunitiesFilter
  statusFilter?: string[]
  sort: ListSortField
  order: ListSortOrder
  page: number
  pageSize: number
}

function buildParams(args: Args) {
  const { filter, statusFilter, sort, order, page, pageSize } = args
  const statuses = statusFilter && statusFilter.length > 0 ? statusFilter : [...LIST_STATUSES]
  const params: Record<string, string> = {
    status: statuses.join(','),
    sort,
    order,
    page: String(page),
    limit: String(pageSize),
  }
  if (filter.subcategory?.length) params.subcategory = filter.subcategory.join(',')
  if (filter.type?.length) params.type = filter.type.join(',')
  if (filter.platform?.length) params.platform = filter.platform.join(',')
  if (filter.assignee?.length) params.assignee = filter.assignee.join(',')
  if (filter.minBudget != null) params.minBudget = String(filter.minBudget)
  if (filter.maxBudget != null) params.maxBudget = String(filter.maxBudget)
  if (filter.from) params.from = filter.from
  if (filter.to) params.to = filter.to
  if (filter.search) params.search = filter.search
  return params
}

export function useOpportunityList(args: Args) {
  return useQuery<OpportunityPage>({
    queryKey: ['opportunities-list', args],
    queryFn: async () => {
      const res = await api.get('/opportunities', { params: buildParams(args) })
      return res.data
    },
    placeholderData: (prev) => prev,
  })
}
