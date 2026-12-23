import { useState } from 'react'
import { useNavigate } from 'react-router'
import { DashboardSwitcher } from '@/features/dashboard/components/dashboard-switcher'
import { DashboardToolbar } from './components/dashboard-toolbar'
import { useDashboardFilters } from './use-dashboard-filters'
import type { DashboardFilters } from './types'
import { DashboardSkeleton } from './components/dashboard-skeleton'
import { GeographicDistribution } from './components/geographic-distribution'
import {
  useExecutiveSummary,
  useFiverrGeographicDistribution,
  useFiverrInboxVolume,
  type FiverrDrilldownMetric,
} from './use-fiverr-dashboard'
import { FiverrKpiStrip } from './components/fiverr-kpi-strip'
import { FiverrDrilldownPanel } from './components/fiverr-drilldown-panel'
import { PipelineAnalysisSection } from './components/pipeline-analysis'
import { RevenueAnalysisSection } from './components/revenue-analysis'
import { TeamPerformanceSection } from './components/team-performance'
import { InboxVolumeChart } from './components/inbox-volume-chart'

export function FiverrDashboard() {
  const { filters, setPreset, setCustomRange, toggleIncludeExcluded, refetch } =
    useDashboardFilters()
  const summaryQuery = useExecutiveSummary(filters)
  const navigate = useNavigate()
  const updatedAt = summaryQuery.dataUpdatedAt
    ? new Date(summaryQuery.dataUpdatedAt).toISOString()
    : undefined

  return (
    <div className="relative">
      <div className="absolute right-0 top-0 z-10">
        <DashboardSwitcher
          tabs={[
            {
              key: 'operational',
              label: 'Operational',
              active: false,
              onClick: () => navigate('/'),
            },
            { key: 'fiverr', label: 'Fiverr', active: true, onClick: () => {} },
          ]}
        />
      </div>

      <h1
        className="text-2xl text-ink"
        style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
      >
        Fiverr Dashboard
      </h1>
      <p className="text-sm text-muted mt-1">Inbound leads, pipeline and revenue from Fiverr</p>

      <div className="mt-5">
        <DashboardToolbar
          filters={filters}
          isFetching={summaryQuery.isFetching}
          updatedAt={updatedAt}
          onPresetChange={setPreset}
          onCustomRange={setCustomRange}
          onToggleIncludeExcluded={toggleIncludeExcluded}
          onRefresh={refetch}
        />
      </div>

      <FiverrSections filters={filters} />
    </div>
  )
}

function FiverrSections({ filters }: { filters: DashboardFilters }) {
  const summaryQuery = useExecutiveSummary(filters)
  const geoQuery = useFiverrGeographicDistribution(filters)
  const inboxVolumeQuery = useFiverrInboxVolume(filters)
  const [drilldownMetric, setDrilldownMetric] = useState<FiverrDrilldownMetric | null>(null)

  return (
    <div>
      <div className="mt-5">
        <h2
          className="text-xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          New Leads
        </h2>
        <p className="text-sm text-muted mt-1">Inbound Fiverr leads first contacted in range</p>
      </div>

      {summaryQuery.isLoading ? (
        <DashboardSkeleton />
      ) : (
        <div className="mt-5">
          <FiverrKpiStrip kpis={summaryQuery.data ?? []} onDrilldown={setDrilldownMetric} />
        </div>
      )}

      <div className="mt-4">
        <InboxVolumeChart data={inboxVolumeQuery.data} loading={inboxVolumeQuery.isLoading} />
      </div>

      <div className="mt-4">
        <GeographicDistribution data={geoQuery.data} loading={geoQuery.isLoading} />
      </div>

      <PipelineAnalysisSection includeExcluded={filters.includeExcluded} />

      <RevenueAnalysisSection filters={filters} />

      <TeamPerformanceSection filters={filters} />

      <FiverrDrilldownPanel
        metric={drilldownMetric}
        filters={filters}
        onClose={() => setDrilldownMetric(null)}
      />
    </div>
  )
}
