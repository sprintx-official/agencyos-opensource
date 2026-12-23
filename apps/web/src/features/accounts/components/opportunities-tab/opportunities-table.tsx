import { EditableCell } from '../editable-cell'
import { SelectCell } from '../account-table/cells/select-cell'
import { DateCell } from '../account-table/cells/date-cell'
import { OpportunityBudgetCell } from './opportunity-budget-cell'
import { opportunityStatusBadge, opportunityTypeBadge } from '@/shared/lib/constants'
import {
  getOpportunityStatusesForType,
  type LostReason,
  type OpportunityStatus,
  type OpportunityType,
} from '@agencyos/types'

export interface OpportunityRow {
  id: string
  title: string
  description: string
  type: OpportunityType
  status: OpportunityStatus
  budget: string | null
  postedAt: string | null
  lostReason: LostReason | null
  lostNote: string | null
  createdAt: string
}

interface OpportunitiesTableProps {
  opportunities: OpportunityRow[]
  onUpdateTitle: (id: string, title: string) => Promise<void>
  onUpdateType: (id: string, type: OpportunityType) => Promise<void>
  onUpdateStatus: (id: string, status: OpportunityStatus) => Promise<void>
  onUpdateBudget: (id: string, budget: string) => Promise<void>
  onUpdateReceivedAt: (id: string, iso: string | null) => Promise<void>
  onOpen: (id: string) => void
  onContextMenu: (e: React.MouseEvent, row: OpportunityRow) => void
}

const TYPE_OPTIONS = [
  { value: 'JOB', label: 'Job' },
  { value: 'INBOUND_INQUIRY', label: 'Inbound Inquiry' },
  { value: 'OUTBOUND_INQUIRY', label: 'Outbound Inquiry' },
].map((o) => ({
  ...o,
  ...opportunityTypeBadge[o.value],
  badgeBg: opportunityTypeBadge[o.value]?.bg,
  badgeText: opportunityTypeBadge[o.value]?.text,
}))

function buildStatusOptions(type: OpportunityType) {
  return getOpportunityStatusesForType(type).map((s) => {
    const b = opportunityStatusBadge[s]
    return { value: s, label: b?.label ?? s, badgeBg: b?.bg, badgeText: b?.text }
  })
}

export function OpportunitiesTable({
  opportunities,
  onUpdateTitle,
  onUpdateType,
  onUpdateStatus,
  onUpdateBudget,
  onUpdateReceivedAt,
  onOpen,
  onContextMenu,
}: OpportunitiesTableProps) {
  return (
    <div className="bg-white border border-border rounded-xl overflow-x-auto">
      <div className="grid grid-cols-[1.5fr_2fr_1fr_1fr_1fr_1fr_1fr_auto] gap-4 px-5 py-3 border-b border-border bg-surface min-w-[1080px]">
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Title</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Description</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Type</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Status</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Budget</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Received</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Created</p>
        <div className="w-5" />
      </div>

      {opportunities.map((row) => (
        <div
          key={row.id}
          onContextMenu={(e) => onContextMenu(e, row)}
          className="grid grid-cols-[1.5fr_2fr_1fr_1fr_1fr_1fr_1fr_auto] gap-4 px-5 py-3 items-center border-b border-border last:border-b-0 hover:bg-warm/40 transition-colors min-w-[1080px]"
        >
          <EditableCell
            value={row.title}
            required
            onSave={(value) => onUpdateTitle(row.id, value)}
          />

          <button
            type="button"
            onClick={() => onOpen(row.id)}
            title={row.description || 'No description'}
            className="text-left text-sm text-ink/80 truncate hover:text-ink transition-colors cursor-pointer"
          >
            {row.description ? row.description : <span className="text-muted">—</span>}
          </button>

          <SelectCell
            value={row.type}
            options={TYPE_OPTIONS}
            allowClear={false}
            onChange={(value) => onUpdateType(row.id, value as OpportunityType)}
          />

          <SelectCell
            value={row.status}
            options={buildStatusOptions(row.type)}
            allowClear={false}
            onChange={(value) => onUpdateStatus(row.id, value as OpportunityStatus)}
          />

          <OpportunityBudgetCell
            value={row.budget}
            onSave={(value) => onUpdateBudget(row.id, value)}
          />

          <DateCell value={row.postedAt} onChange={(iso) => onUpdateReceivedAt(row.id, iso)} />

          <span className="text-sm text-muted">{new Date(row.createdAt).toLocaleDateString()}</span>

          <button
            type="button"
            onClick={() => onOpen(row.id)}
            className="w-6 h-6 flex items-center justify-center rounded text-muted hover:text-ink hover:bg-warm transition-colors"
            title="Open opportunity"
            aria-label="Open opportunity"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  )
}
