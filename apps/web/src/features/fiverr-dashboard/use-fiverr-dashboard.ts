import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { Account, OpportunityInfo, DeliverableListRow } from '@agencyos/types'
import type { Kpi, DashboardFilters } from './types'

export type FiverrDrilldownMetric =
  | 'totalLeads'
  | 'conversion'
  | 'inProgress'
  | 'lost'
  | 'pipelineValue'
  | 'avgDealSize'

type FiverrDrilldownResult =
  | { kind: 'accounts'; rows: Account[]; total: number }
  | { kind: 'opportunities'; rows: OpportunityInfo[]; total: number }

function filtersToParams(filters: DashboardFilters): Record<string, string> {
  const params: Record<string, string> = {
    from: filters.range.from,
    to: filters.range.to,
  }
  if (filters.channelIds.length > 0) params.channelIds = filters.channelIds.join(',')
  if (filters.includeExcluded) params.includeExcluded = '1'
  return params
}

export function useExecutiveSummary(filters: DashboardFilters) {
  return useQuery<Kpi[]>({
    queryKey: ['fiverr-dashboard', 'executive-summary', filtersToParams(filters)],
    queryFn: async () => {
      const { data } = await api.get('/fiverr-dashboard/executive-summary', {
        params: filtersToParams(filters),
      })
      return data.data as Kpi[]
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })
}

export interface FiverrInboxVolume {
  points: Array<{ date: string; count: number }>
}

export function useFiverrInboxVolume(filters: DashboardFilters) {
  return useQuery<FiverrInboxVolume>({
    queryKey: ['fiverr-dashboard', 'inbox-volume', filtersToParams(filters)],
    queryFn: async () => {
      const { data } = await api.get('/fiverr-dashboard/inbox-volume', {
        params: filtersToParams(filters),
      })
      return data.data as FiverrInboxVolume
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })
}

export function useFiverrDrilldown(
  metric: FiverrDrilldownMetric | null,
  filters: DashboardFilters,
) {
  return useQuery<FiverrDrilldownResult>({
    queryKey: ['fiverr-dashboard', 'drilldown', metric, filtersToParams(filters)],
    queryFn: async () => {
      const { data } = await api.get(`/fiverr-dashboard/drilldown/${metric}`, {
        params: filtersToParams(filters),
      })
      return data.data as FiverrDrilldownResult
    },
    enabled: metric !== null,
  })
}

interface PipelineStage {
  status: string
  label: string
  count: number
  value: number
}

export interface PipelineAnalysis {
  totalPipelineValue: number
  activeCount: number
  inProgressValue: number
  lostValue: number
  dealSize: { buckets: Array<{ key: string; label: string; count: number }>; dealsTracked: number }
  byStage: PipelineStage[]
  winRate: {
    byCount: number
    byValue: number
    wonCount: number
    lostCount: number
    wonValue: number
    lostValue: number
  }
  avgDealSize: number
  avgAgeDays: number
  topOpenDeals: Array<{
    id: string
    title: string
    budget: number
    status: string
    accountName: string | null
  }>
}

type TeamColorKey = 'green' | 'slate' | 'purple' | 'red' | 'amber' | 'blue'

export interface FiverrTeamMember {
  id: string
  name: string
  initials: string
  avatarUrl: string | null
  leads: number
  won: number
  lost: number
  inProgress: number
  conversion: number
  pipelineValue: number
  color: TeamColorKey
}

interface FiverrTeamPerformance {
  members: FiverrTeamMember[]
  totalLeads: number
}

export function useFiverrTeamPerformance(filters: DashboardFilters) {
  return useQuery<FiverrTeamPerformance>({
    queryKey: ['fiverr-dashboard', 'team-performance', filtersToParams(filters)],
    queryFn: async () => {
      const { data } = await api.get('/fiverr-dashboard/team-performance', {
        params: filtersToParams(filters),
      })
      return data.data as FiverrTeamPerformance
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })
}

export interface RevenueGroup {
  totalRevenue: number
  orders: number
  avgOrderValue: number
}

interface FiverrRevenueAnalysis {
  newLeads: RevenueGroup
  olderLeads: RevenueGroup
  total: RevenueGroup
}

export type RevenueDrilldownMetric = 'total' | 'new' | 'older'

export function useRevenueDrilldown(
  metric: RevenueDrilldownMetric | null,
  filters: DashboardFilters,
) {
  return useQuery<{ rows: DeliverableListRow[]; total: number }>({
    queryKey: ['fiverr-dashboard', 'revenue-drilldown', metric, filtersToParams(filters)],
    queryFn: async () => {
      const { data } = await api.get(`/fiverr-dashboard/revenue-drilldown/${metric}`, {
        params: filtersToParams(filters),
      })
      return data.data as { rows: DeliverableListRow[]; total: number }
    },
    enabled: metric !== null,
  })
}

export function useFiverrRevenueAnalysis(filters: DashboardFilters) {
  return useQuery<FiverrRevenueAnalysis>({
    queryKey: ['fiverr-dashboard', 'revenue-analysis', filtersToParams(filters)],
    queryFn: async () => {
      const { data } = await api.get('/fiverr-dashboard/revenue-analysis', {
        params: filtersToParams(filters),
      })
      return data.data as FiverrRevenueAnalysis
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })
}

export interface FiverrGeographicDistribution {
  buckets: Array<{ key: string; label: string; count: number }>
  totalLeads: number
}

export function useFiverrGeographicDistribution(filters: DashboardFilters) {
  return useQuery<FiverrGeographicDistribution>({
    queryKey: ['fiverr-dashboard', 'geographic-distribution', filtersToParams(filters)],
    queryFn: async () => {
      const { data } = await api.get('/fiverr-dashboard/geographic-distribution', {
        params: filtersToParams(filters),
      })
      return data.data as FiverrGeographicDistribution
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })
}

export type PipelineDrilldownMetric = 'totalPipeline' | 'inProgress' | 'lost'

export function usePipelineDrilldown(
  metric: PipelineDrilldownMetric | null,
  includeExcluded: boolean,
) {
  return useQuery<{ rows: OpportunityInfo[]; total: number }>({
    queryKey: ['fiverr-dashboard', 'pipeline-drilldown', metric, includeExcluded],
    queryFn: async () => {
      const { data } = await api.get(`/fiverr-dashboard/pipeline-drilldown/${metric}`, {
        params: includeExcluded ? { includeExcluded: '1' } : {},
      })
      return data.data as { rows: OpportunityInfo[]; total: number }
    },
    enabled: metric !== null,
  })
}

export function usePipelineAnalysis(includeExcluded: boolean) {
  return useQuery<PipelineAnalysis>({
    queryKey: ['fiverr-dashboard', 'pipeline-analysis', includeExcluded],
    queryFn: async () => {
      const { data } = await api.get('/fiverr-dashboard/pipeline-analysis', {
        params: includeExcluded ? { includeExcluded: '1' } : {},
      })
      return data.data as PipelineAnalysis
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })
}
