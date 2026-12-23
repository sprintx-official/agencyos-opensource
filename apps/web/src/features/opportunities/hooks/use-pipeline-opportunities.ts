import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { OpportunityInfo, OpportunityPage } from '../types'
import type { OpportunitiesFilter } from './use-opportunity-filters'

const PIPELINE_STATUSES = [
  'NEW',
  'PURSUING',
  'IN_PROGRESS',
  'APPLIED',
  'INTERVIEWING',
  'WON',
  'LOST',
  'SKIPPED',
] as const

type PipelineStatus = (typeof PIPELINE_STATUSES)[number]

function buildParams(status: PipelineStatus, filter: OpportunitiesFilter) {
  const params: Record<string, string> = { status, limit: '200' }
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

function useOpportunitiesByStatus(status: PipelineStatus, filter: OpportunitiesFilter) {
  return useQuery<OpportunityPage>({
    queryKey: ['opportunities-pipeline', status, filter],
    queryFn: async () => {
      const res = await api.get('/opportunities', { params: buildParams(status, filter) })
      return res.data
    },
    staleTime: 30 * 1000,
  })
}

export interface PipelineColumn {
  status: PipelineStatus
  opportunities: OpportunityInfo[]
  total: number
  isLoading: boolean
  isError: boolean
}

export function usePipelineOpportunities(filter: OpportunitiesFilter) {
  const newOpps = useOpportunitiesByStatus('NEW', filter)
  const pursuing = useOpportunitiesByStatus('PURSUING', filter)
  const inProgress = useOpportunitiesByStatus('IN_PROGRESS', filter)
  const applied = useOpportunitiesByStatus('APPLIED', filter)
  const interviewing = useOpportunitiesByStatus('INTERVIEWING', filter)
  const won = useOpportunitiesByStatus('WON', filter)
  const lost = useOpportunitiesByStatus('LOST', filter)
  const skipped = useOpportunitiesByStatus('SKIPPED', filter)

  const queries = {
    NEW: newOpps,
    PURSUING: pursuing,
    IN_PROGRESS: inProgress,
    APPLIED: applied,
    INTERVIEWING: interviewing,
    WON: won,
    LOST: lost,
    SKIPPED: skipped,
  }

  const columns: PipelineColumn[] = PIPELINE_STATUSES.map((status) => {
    const q = queries[status]
    return {
      status,
      opportunities: q.data?.data ?? [],
      total: q.data?.pagination.total ?? 0,
      isLoading: q.isLoading,
      isError: q.isError,
    }
  })

  const isLoading = Object.values(queries).some((q) => q.isLoading)
  const isError = Object.values(queries).every((q) => q.isError)
  const allOpportunities = columns.flatMap((c) => c.opportunities)

  return { columns, allOpportunities, isLoading, isError }
}
