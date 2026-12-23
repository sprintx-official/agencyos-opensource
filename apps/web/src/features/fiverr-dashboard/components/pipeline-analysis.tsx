import { useState } from 'react'
import { Money } from '@/shared/components/money'
import { Modal } from '@/shared/components/modal/modal'
import {
  useOpportunityDetail,
  useOpportunityDetailStatus,
} from '@/shared/hooks/use-dashboard-shared'
import { DealSizeDistribution } from './deal-size-distribution'
import { OpportunityDetail } from '@/features/opportunities/components/opportunity-detail'
import {
  usePipelineAnalysis,
  usePipelineDrilldown,
  type PipelineAnalysis,
  type PipelineDrilldownMetric,
} from '../use-fiverr-dashboard'
import { OpportunityDrilldownBody } from './opportunity-drilldown-body'

const PIPELINE_DRILLDOWN_TITLES: Record<PipelineDrilldownMetric, string> = {
  totalPipeline: 'Total Pipeline — Active Opportunities',
  inProgress: 'In Progress — Opportunities',
  lost: 'Lost — Opportunities',
}

function PipelineDrilldownPanel({
  metric,
  includeExcluded,
  onClose,
}: {
  metric: PipelineDrilldownMetric | null
  includeExcluded: boolean
  onClose: () => void
}) {
  const { data, isLoading } = usePipelineDrilldown(metric, includeExcluded)
  return (
    <Modal open={metric !== null} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-[90vw] max-w-[90vw] max-h-[88vh] flex flex-col modal-panel">
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
          <div>
            <h2
              className="text-lg text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {metric ? PIPELINE_DRILLDOWN_TITLES[metric] : ''}
            </h2>
            {data && (
              <p className="text-xs text-muted mt-0.5">
                {data.total} opportunit{data.total === 1 ? 'y' : 'ies'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink text-sm px-2 py-1"
          >
            Close
          </button>
        </div>
        <div className="flex-1 min-h-0 flex flex-col p-3">
          <OpportunityDrilldownBody rows={data?.rows ?? []} isLoading={isLoading} />
        </div>
      </div>
    </Modal>
  )
}

function ValueTile({
  label,
  value,
  subtitle,
  tone = 'default',
  onSelect,
}: {
  label: string
  value: number
  subtitle?: string
  tone?: 'default' | 'positive' | 'negative'
  onSelect?: () => void
}) {
  const valueClass =
    tone === 'positive'
      ? 'text-tag-green-text'
      : tone === 'negative'
        ? 'text-destructive'
        : 'text-ink'
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={!onSelect}
      className={`bg-white border border-border rounded-xl p-5 flex flex-col text-left ${
        onSelect ? 'cursor-pointer hover:border-ink/30 transition-colors' : 'cursor-default'
      }`}
    >
      <p className="text-xs text-muted uppercase tracking-wider font-medium">{label}</p>
      <p className={`text-3xl font-semibold mt-2 ${valueClass}`}>
        <Money amount={value} />
      </p>
      {subtitle && <p className="text-xs text-muted mt-2">{subtitle}</p>}
    </button>
  )
}

function StatTile({ label, value, subtitle }: { label: string; value: string; subtitle?: string }) {
  return (
    <div className="bg-white border border-border rounded-xl p-5 flex flex-col">
      <p className="text-xs text-muted uppercase tracking-wider font-medium">{label}</p>
      <p className="text-3xl font-semibold mt-2 text-ink">{value}</p>
      {subtitle && <p className="text-xs text-muted mt-2">{subtitle}</p>}
    </div>
  )
}

function MoneyStatTile({
  label,
  value,
  subtitle,
}: {
  label: string
  value: number
  subtitle?: string
}) {
  return (
    <div className="bg-white border border-border rounded-xl p-5 flex flex-col">
      <p className="text-xs text-muted uppercase tracking-wider font-medium">{label}</p>
      <p className="text-3xl font-semibold mt-2 text-ink">
        <Money amount={value} />
      </p>
      {subtitle && <p className="text-xs text-muted mt-2">{subtitle}</p>}
    </div>
  )
}

function StageBars({ data }: { data: PipelineAnalysis }) {
  const maxCount = Math.max(1, ...data.byStage.map((s) => s.count))
  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <p className="text-sm font-medium text-ink mb-4">Pipeline by Stage</p>
      {data.byStage.length === 0 ? (
        <p className="text-sm text-muted">No active opportunities</p>
      ) : (
        <div className="flex flex-col gap-3">
          {data.byStage.map((s) => (
            <div key={s.status} className="flex items-center gap-3">
              <span className="w-28 text-xs text-muted shrink-0">{s.label}</span>
              <div className="flex-1 bg-warm rounded h-6 relative overflow-hidden">
                <div
                  className="bg-tag-blue-text/70 h-full rounded"
                  style={{ width: `${(s.count / maxCount) * 100}%` }}
                />
              </div>
              <span className="w-8 text-sm text-ink text-right shrink-0">{s.count}</span>
              <span className="w-20 text-xs text-muted text-right shrink-0">
                <Money amount={s.value} />
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function TopOpenDeals({
  data,
  onSelect,
}: {
  data: PipelineAnalysis
  onSelect: (id: string) => void
}) {
  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <p className="text-sm font-medium text-ink mb-4">Top Open Deals</p>
      {data.topOpenDeals.length === 0 ? (
        <p className="text-sm text-muted">No open deals</p>
      ) : (
        <div className="flex flex-col divide-y divide-border">
          {data.topOpenDeals.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelect(d.id)}
              className="flex items-center justify-between gap-3 py-2 text-left hover:bg-warm/40 -mx-2 px-2 rounded transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm text-ink truncate">{d.title}</p>
                <p className="text-xs text-muted truncate">
                  {d.accountName ?? '—'} · {d.status}
                </p>
              </div>
              <span className="text-sm font-medium text-ink shrink-0">
                <Money amount={d.budget} />
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function OpportunityDetailLoader({ id, onClose }: { id: string; onClose: () => void }) {
  const { data } = useOpportunityDetail(id)
  const statusMutation = useOpportunityDetailStatus(id, ['fiverr-dashboard'])

  if (!data) return null
  return (
    <OpportunityDetail
      opportunity={data}
      onClose={onClose}
      onStatusChange={(oppId, status) => statusMutation.mutate({ id: oppId, status })}
    />
  )
}

export function PipelineAnalysisSection({ includeExcluded }: { includeExcluded: boolean }) {
  const query = usePipelineAnalysis(includeExcluded)
  const data = query.data
  const [selectedDealId, setSelectedDealId] = useState<string | null>(null)
  const [tileMetric, setTileMetric] = useState<PipelineDrilldownMetric | null>(null)

  return (
    <div className="mt-8">
      <div>
        <h2
          className="text-xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Pipeline Analysis
        </h2>
        <p className="text-sm text-muted mt-1">
          Live pipeline across all active Fiverr opportunities — not affected by the date filter
        </p>
      </div>

      {query.isLoading || !data ? (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="bg-white border border-border rounded-xl p-5 h-28 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
            <ValueTile
              label="Total Pipeline Value"
              value={data.totalPipelineValue}
              subtitle={`${data.activeCount} active deal${data.activeCount === 1 ? '' : 's'}`}
              onSelect={() => setTileMetric('totalPipeline')}
            />
            <ValueTile
              label="In Progress"
              value={data.inProgressValue}
              tone="positive"
              onSelect={() => setTileMetric('inProgress')}
            />
            <ValueTile
              label="Lost Value"
              value={data.lostValue}
              tone="negative"
              onSelect={() => setTileMetric('lost')}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-3">
            <StatTile
              label="Win Rate"
              value={`${data.winRate.byCount}%`}
              subtitle={`${data.winRate.wonCount} won · ${data.winRate.lostCount} lost (${data.winRate.byValue}% by value)`}
            />
            <MoneyStatTile
              label="Avg Deal Size"
              value={data.avgDealSize}
              subtitle={`${data.dealSize.dealsTracked} deals tracked`}
            />
            <StatTile
              label="Avg Age"
              value={`${data.avgAgeDays}d`}
              subtitle="days open (from received date)"
            />
          </div>

          <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
            <StageBars data={data} />
            <TopOpenDeals data={data} onSelect={setSelectedDealId} />
          </div>

          <div className="mt-3">
            <DealSizeDistribution
              buckets={data.dealSize.buckets}
              totalDealsTracked={data.dealSize.dealsTracked}
            />
          </div>
        </>
      )}

      {selectedDealId && (
        <OpportunityDetailLoader id={selectedDealId} onClose={() => setSelectedDealId(null)} />
      )}

      <PipelineDrilldownPanel
        metric={tileMetric}
        includeExcluded={includeExcluded}
        onClose={() => setTileMetric(null)}
      />
    </div>
  )
}
