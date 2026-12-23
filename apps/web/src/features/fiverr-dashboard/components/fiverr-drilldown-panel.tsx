import { Modal } from '@/shared/components/modal/modal'
import type { DashboardFilters } from '../types'
import { useFiverrDrilldown, type FiverrDrilldownMetric } from '../use-fiverr-dashboard'
import { AccountDrilldownBody } from './account-drilldown-body'
import { OpportunityDrilldownBody } from './opportunity-drilldown-body'

const METRIC_TITLES: Record<FiverrDrilldownMetric, string> = {
  totalLeads: 'Total Leads',
  conversion: 'Converted Clients',
  inProgress: 'In Progress',
  lost: 'Lost Deals',
  pipelineValue: 'Pipeline Value — Opportunities',
  avgDealSize: 'Avg Deal Size — Opportunities',
}

interface FiverrDrilldownPanelProps {
  metric: FiverrDrilldownMetric | null
  filters: DashboardFilters
  onClose: () => void
}

export function FiverrDrilldownPanel({ metric, filters, onClose }: FiverrDrilldownPanelProps) {
  const { data, isLoading } = useFiverrDrilldown(metric, filters)

  return (
    <Modal open={metric !== null} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-[90vw] max-w-[90vw] max-h-[88vh] flex flex-col modal-panel">
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
          <div>
            <h2
              className="text-lg text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {metric ? METRIC_TITLES[metric] : ''}
            </h2>
            {data && (
              <p className="text-xs text-muted mt-0.5">
                {data.total} record{data.total === 1 ? '' : 's'}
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
          {data?.kind === 'opportunities' ? (
            <OpportunityDrilldownBody rows={data.rows} isLoading={isLoading} />
          ) : (
            <AccountDrilldownBody
              rows={data?.kind === 'accounts' ? data.rows : []}
              isLoading={isLoading}
            />
          )}
        </div>
      </div>
    </Modal>
  )
}
