import { useMemo } from 'react'
import { type DropResult } from '@hello-pangea/dnd'
import { toast } from 'sonner'
import {
  getOpportunityStatusesForType,
  isStatusAllowedForType,
  type OpportunityStatus,
  type OpportunityType,
} from '@agencyos/types'
import { timeAgo } from '@/shared/lib/utils'
import { PLATFORM_BADGE, PLATFORM_LABELS } from '@/shared/lib/constants'
import { useHideFinance, FINANCE_MASK } from '@/shared/components/money'
import { KanbanBoard } from '@/shared/components/kanban-board'
import type { OpportunityInfo } from '../types'
import type { PipelineColumn } from '../hooks/use-pipeline-opportunities'
import { OpportunityAssignee } from './opportunity-assignee'

const COLUMN_LABELS: Record<string, string> = {
  NEW: 'New',
  PURSUING: 'Pursuing',
  IN_PROGRESS: 'In Progress',
  APPLIED: 'Applied',
  INTERVIEWING: 'Interviewing',
  WON: 'Won',
  LOST: 'Lost',
  SKIPPED: 'Skipped',
}

const TERMINAL_STATUSES = new Set(['WON', 'LOST', 'SKIPPED'])

const DEFAULT_PLATFORM_BADGE = { bg: 'bg-gray-100', text: 'text-gray-500' }

const columnHeaderStyle: Record<string, string> = {
  WON: 'bg-green-50 border-green-200',
  LOST: 'bg-red-50 border-red-200',
  SKIPPED: 'bg-gray-100 border-gray-300',
}

const columnBadgeStyle: Record<string, { bg: string; text: string }> = {
  NEW: { bg: 'bg-gray-100', text: 'text-gray-600' },
  PURSUING: { bg: 'bg-tag-blue', text: 'text-tag-blue-text' },
  IN_PROGRESS: { bg: 'bg-tag-blue', text: 'text-tag-blue-text' },
  APPLIED: { bg: 'bg-tag-purple', text: 'text-tag-purple-text' },
  INTERVIEWING: { bg: 'bg-tag-amber', text: 'text-tag-amber-text' },
  WON: { bg: 'bg-tag-green', text: 'text-tag-green-text' },
  LOST: { bg: 'bg-tag-red', text: 'text-tag-red-text' },
  SKIPPED: { bg: 'bg-gray-200', text: 'text-gray-600' },
}

const TYPE_LABELS: Record<string, string> = {
  JOB: 'Job',
  INBOUND_INQUIRY: 'Inbound',
  OUTBOUND_INQUIRY: 'Outbound',
}

function OpportunityKanbanCard({
  opportunity,
  onClick,
  onAssigneeChange,
}: {
  opportunity: OpportunityInfo
  onClick: () => void
  onAssigneeChange: (userId: string | null) => void | Promise<void>
}) {
  const hideFinance = useHideFinance()
  const platformBadge = opportunity.platform
    ? (PLATFORM_BADGE[opportunity.platform] ?? DEFAULT_PLATFORM_BADGE)
    : DEFAULT_PLATFORM_BADGE
  const platformLabel = opportunity.platform
    ? (PLATFORM_LABELS[opportunity.platform] ?? opportunity.platform)
    : (TYPE_LABELS[opportunity.type] ?? opportunity.type)
  const isTerminal = TERMINAL_STATUSES.has(opportunity.status)
  return (
    <div
      className={`space-y-1.5 ${isTerminal && opportunity.status !== 'WON' ? 'opacity-70' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <span
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${platformBadge.bg} ${platformBadge.text}`}
          >
            {platformLabel}
          </span>
        </div>
        <span className="text-[10px] text-muted whitespace-nowrap">
          {opportunity.postedAt ? timeAgo(opportunity.postedAt) : timeAgo(opportunity.createdAt)}
        </span>
      </div>

      <p className="text-sm font-medium text-ink leading-snug line-clamp-2">{opportunity.title}</p>

      {(opportunity.budget || opportunity.budgetRaw) && (
        <p className="text-xs font-medium text-ink">
          {hideFinance ? (
            FINANCE_MASK
          ) : (
            <>
              {opportunity.budget ? `$${opportunity.budget}` : opportunity.budgetRaw}
              {opportunity.budgetType && (
                <span className="text-muted font-normal"> · {opportunity.budgetType}</span>
              )}
            </>
          )}
        </p>
      )}

      {opportunity.techStack.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {opportunity.techStack.slice(0, 3).map((tech) => (
            <span
              key={tech}
              className="text-[10px] px-1.5 py-0.5 bg-warm rounded text-muted font-medium"
            >
              {tech}
            </span>
          ))}
          {opportunity.techStack.length > 3 && (
            <span className="text-[10px] px-1.5 py-0.5 bg-warm rounded text-muted font-medium">
              +{opportunity.techStack.length - 3}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <OpportunityAssignee
          assignedTo={opportunity.assignedTo ?? null}
          assignedToId={opportunity.assignedToId}
          onAssign={onAssigneeChange}
          variant="inline"
        />
        {opportunity.accountContact && (
          <span className="min-w-0 truncate text-[11px] text-muted">
            &rarr; {opportunity.accountContact.name}
          </span>
        )}
      </div>
    </div>
  )
}

interface OpportunityPipelineProps {
  columns: PipelineColumn[]
  allOpportunities: OpportunityInfo[]
  typeFilter?: string[]
  statusFilter?: string[]
  onStatusChange: (id: string, status: string) => void
  onOpportunityClick: (opportunity: OpportunityInfo) => void
  onAssigneeChange: (id: string, userId: string | null) => void | Promise<void>
}

function visibleColumnsForFilter(
  columns: PipelineColumn[],
  typeFilter?: string[],
  statusFilter?: string[],
): PipelineColumn[] {
  let visible = columns
  if (statusFilter && statusFilter.length > 0) {
    const selected = new Set(statusFilter)
    visible = visible.filter((c) => selected.has(c.status))
  }
  if (typeFilter && typeFilter.length === 1) {
    const allowed = new Set(getOpportunityStatusesForType(typeFilter[0] as OpportunityType))
    visible = visible.filter((c) => allowed.has(c.status))
  }
  return visible
}

export function MobileOpportunityList({
  columns,
  typeFilter,
  statusFilter,
  onOpportunityClick,
  onAssigneeChange,
}: {
  columns: PipelineColumn[]
  typeFilter?: string[]
  statusFilter?: string[]
  onOpportunityClick: (opportunity: OpportunityInfo) => void
  onAssigneeChange: (id: string, userId: string | null) => void | Promise<void>
}) {
  const visible = visibleColumnsForFilter(columns, typeFilter, statusFilter)
  const nonEmpty = visible.filter((c) => c.opportunities.length > 0)
  if (nonEmpty.length === 0) return null

  return (
    <div className="space-y-6">
      {nonEmpty.map((col) => {
        const badge = columnBadgeStyle[col.status] ?? columnBadgeStyle.PURSUING
        return (
          <div key={col.status}>
            <div className="flex items-center gap-2 mb-3">
              <span
                className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${badge.bg} ${badge.text}`}
              >
                {COLUMN_LABELS[col.status]}
              </span>
              <span className="text-xs text-muted font-medium">({col.total})</span>
            </div>

            <div className="space-y-2">
              {col.opportunities.map((opportunity) => (
                <div
                  key={opportunity.id}
                  className="bg-white border border-border rounded-lg shadow-sm p-3 cursor-pointer hover:shadow-md transition-shadow"
                >
                  <OpportunityKanbanCard
                    opportunity={opportunity}
                    onClick={() => onOpportunityClick(opportunity)}
                    onAssigneeChange={(userId) => onAssigneeChange(opportunity.id, userId)}
                  />
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function OpportunityPipeline({
  columns,
  allOpportunities,
  typeFilter,
  statusFilter,
  onStatusChange,
  onOpportunityClick,
  onAssigneeChange,
}: OpportunityPipelineProps) {
  const opportunityById = useMemo(
    () => new Map(allOpportunities.map((o) => [o.id, o])),
    [allOpportunities],
  )
  const visibleColumns = useMemo(
    () => visibleColumnsForFilter(columns, typeFilter, statusFilter),
    [columns, typeFilter, statusFilter],
  )

  const boardColumns = useMemo(
    () => visibleColumns.map((c) => ({ id: c.status, label: COLUMN_LABELS[c.status] })),
    [visibleColumns],
  )
  const itemsByColumn = useMemo(() => {
    const map: Record<string, OpportunityInfo[]> = {}
    for (const c of visibleColumns) map[c.status] = c.opportunities
    return map
  }, [visibleColumns])
  const totalByColumn = useMemo(() => {
    const map: Record<string, number> = {}
    for (const c of visibleColumns) map[c.status] = c.total
    return map
  }, [visibleColumns])

  function onDragEnd(result: DropResult) {
    if (!result.destination) return
    const newStatus = result.destination.droppableId as OpportunityStatus
    const id = result.draggableId
    const opportunity = opportunityById.get(id)
    if (!opportunity || opportunity.status === newStatus) return
    if (TERMINAL_STATUSES.has(opportunity.status)) return
    if (!isStatusAllowedForType(newStatus, opportunity.type)) {
      toast.error(`That status isn't available for this opportunity type`)
      return
    }
    onStatusChange(id, newStatus)
  }

  return (
    <KanbanBoard<OpportunityInfo>
      columns={boardColumns}
      itemsByColumn={itemsByColumn}
      getItemId={(o) => o.id}
      onDragEnd={onDragEnd}
      isDragDisabled={(o) => TERMINAL_STATUSES.has(o.status)}
      containerClassName="hidden md:flex gap-4 overflow-x-auto pb-4"
      columnClassName="min-w-[260px] w-[260px] flex-shrink-0 flex flex-col max-h-[calc(100vh-220px)]"
      getDroppableClassName={(isDraggingOver) =>
        `space-y-2 min-h-[120px] flex-1 overflow-y-auto rounded-lg p-2 transition-colors ${
          isDraggingOver ? 'bg-gray-100' : 'bg-gray-50/50'
        }`
      }
      renderColumnHeader={(col) => {
        const badge = columnBadgeStyle[col.id] ?? columnBadgeStyle.PURSUING
        const headerBg = columnHeaderStyle[col.id] ?? 'bg-gray-50 border-border'
        return (
          <div
            className={`flex items-center justify-between mb-3 px-3 py-2 rounded-lg border ${headerBg}`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${badge.bg} ${badge.text}`}
              >
                {COLUMN_LABELS[col.id]}
              </span>
              <span className="text-xs text-muted font-medium">({totalByColumn[col.id] ?? 0})</span>
            </div>
          </div>
        )
      }}
      getCardProps={(o) => ({ 'data-opportunity-id': o.id })}
      getCardClassName={(_o, snapshot) =>
        `kanban-card bg-white border border-border rounded-lg shadow-sm p-3 cursor-pointer hover:shadow-md transition-shadow ${
          snapshot.isDragging ? 'shadow-lg rotate-1' : ''
        }`
      }
      renderCard={(o) => (
        <OpportunityKanbanCard
          opportunity={o}
          onClick={() => onOpportunityClick(o)}
          onAssigneeChange={(userId) => onAssigneeChange(o.id, userId)}
        />
      )}
    />
  )
}
