import type { ReactNode } from 'react'
import { Banknote, CalendarDays, Clock3, Layers3, Tag, UserRound } from 'lucide-react'
import { Mask } from '@/shared/components/money'
import {
  LOST_REASON_LABELS,
  OPPORTUNITY_TYPE_LABELS,
  opportunityTypeBadge,
} from '@/shared/lib/constants'
import { OpportunityAssignee } from './opportunity-assignee'
import { OpportunityContactLink } from './opportunity-contact-link'
import { OpportunitySalesChannel } from './opportunity-sales-channel'
import { PostedDateEditor } from './posted-date-editor'
import { BudgetCell } from './opportunity-table/cells/budget-cell'
import { PlatformCell } from './opportunity-table/cells/platform-cell'
import type { OpportunityInfo } from '../types'

const DEFAULT_BADGE = { bg: 'bg-gray-100', text: 'text-gray-500' }
const FIELD_LABEL = 'text-[11px] text-muted'
const FIELD_VALUE = 'text-xs font-medium text-ink text-right'

interface OpportunityDetailPropertiesProps {
  opportunity: OpportunityInfo
  onStatusChange: (id: string, status: string) => void
  onUpdate: (data: Record<string, unknown>) => void
  onUpdated: (opportunity: OpportunityInfo) => void
}

export function OpportunityDetailProperties({
  opportunity,
  onStatusChange,
  onUpdate,
  onUpdated,
}: OpportunityDetailPropertiesProps) {
  const typeBadge = opportunityTypeBadge[opportunity.type] ?? DEFAULT_BADGE
  const chargeRate = opportunity.metadata?.chargeRate as string | undefined
  const clientTotalSpent = opportunity.metadata?.clientTotalSpent as string | undefined
  const remainingMetadata = opportunity.metadata
    ? Object.entries(opportunity.metadata).filter(
        ([key]) =>
          key !== 'coverLetter' &&
          key !== 'chargeRate' &&
          key !== 'chargeRateRaw' &&
          key !== 'clientTotalSpent',
      )
    : []
  const hasSecondaryProperties = Boolean(
    opportunity.category ||
    opportunity.subcategory ||
    opportunity.responseCount != null ||
    opportunity.sourceUrl,
  )

  return (
    <div className="w-full" data-manage-value="opportunities">
      {(opportunity.status === 'LOST' || opportunity.status === 'SKIPPED') && (
        <LostSummary
          opportunity={opportunity}
          onEdit={() => onStatusChange(opportunity.id, opportunity.status)}
        />
      )}
      <div
        data-testid="opportunity-primary-properties"
        className="grid grid-cols-1 gap-x-12 gap-y-3 lg:grid-cols-2"
      >
        <Property icon={<UserRound className="size-4" />} label="Assignee">
          <OpportunityAssignee
            assignedTo={opportunity.assignedTo ?? null}
            assignedToId={opportunity.assignedToId}
            onAssign={(userId) => onUpdate({ assignedToId: userId })}
            variant="inline"
          />
        </Property>
        <Property icon={<Tag className="size-4" />} label="Type">
          <span
            className={`rounded-md px-2 py-1 text-[11px] font-medium ${typeBadge.bg} ${typeBadge.text}`}
          >
            {OPPORTUNITY_TYPE_LABELS[opportunity.type] ?? opportunity.type}
          </span>
        </Property>
        <Property icon={<Layers3 className="size-4" />} label="Platform">
          <PlatformCell
            value={opportunity.platform}
            placeholder="— Set platform"
            fitContent
            onChange={async (platform) => onUpdate({ platform })}
          />
        </Property>
        <Property icon={<Banknote className="size-4" />} label="Budget">
          <BudgetCell
            budget={opportunity.budget}
            budgetType={opportunity.budgetType}
            fitContent
            onSave={async (budget) => onUpdate(budget)}
          />
        </Property>
        {chargeRate && (
          <Property icon={<Banknote className="size-4" />} label="Our rate">
            <Mask className="text-xs font-medium text-ink">{chargeRate}</Mask>
          </Property>
        )}
        {clientTotalSpent && (
          <Property icon={<Banknote className="size-4" />} label="Client spent">
            <Mask className="text-xs font-medium text-ink">{clientTotalSpent}</Mask>
          </Property>
        )}
        {opportunity.duration && (
          <Property icon={<Clock3 className="size-4" />} label="Duration">
            <span className="text-xs font-medium text-ink">{opportunity.duration}</span>
          </Property>
        )}
        {opportunity.deliveryDays != null && (
          <Property icon={<Clock3 className="size-4" />} label="Delivery">
            <span className="text-xs font-medium text-ink">{opportunity.deliveryDays} days</span>
          </Property>
        )}
        <Property icon={<CalendarDays className="size-4" />} label="Received">
          <PostedDateEditor
            value={opportunity.postedAt}
            onChange={(postedAt) => onUpdate({ postedAt })}
          />
        </Property>
        <Property icon={<UserRound className="size-4" />} label="Contact">
          <OpportunityContactLink
            opportunityId={opportunity.id}
            accountId={opportunity.accountId}
            accountContact={opportunity.accountContact ?? null}
            fieldValueClass={FIELD_VALUE}
            fieldLabelClass={FIELD_LABEL}
            onUpdated={onUpdated}
            inline
          />
        </Property>
        <Property icon={<Layers3 className="size-4" />} label="Sales Channel">
          <OpportunitySalesChannel
            opportunityPlatform={opportunity.platform}
            salesChannel={opportunity.salesChannel ?? null}
            salesChannelId={opportunity.salesChannelId}
            onChange={(salesChannelId) => onUpdate({ salesChannelId })}
            inline
          />
        </Property>
      </div>

      {hasSecondaryProperties && (
        <div className="mt-4 grid grid-cols-1 gap-x-12 border-t border-border pt-3 lg:grid-cols-2">
          {opportunity.category && <TextRow label="Category" value={opportunity.category} />}
          {opportunity.subcategory && (
            <TextRow label="Subcategory" value={opportunity.subcategory} />
          )}
          {opportunity.responseCount != null && (
            <TextRow label="Responses" value={String(opportunity.responseCount)} />
          )}
          {opportunity.sourceUrl && (
            <div className="flex items-center justify-between py-1.5">
              <span className={FIELD_LABEL}>Source</span>
              <a
                href={opportunity.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="max-w-44 truncate text-xs font-medium text-accent hover:underline"
              >
                Open link
              </a>
            </div>
          )}
        </div>
      )}

      {opportunity.techStack.length > 0 && (
        <div className="mt-3 flex items-start gap-3 border-t border-border pt-3">
          <span className={`${FIELD_LABEL} pt-1`}>Tech stack</span>
          <div className="flex flex-wrap gap-1">
            {opportunity.techStack.map((tech) => (
              <span
                key={tech}
                className="rounded-md bg-warm px-2 py-1 text-[10px] font-medium text-muted"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      )}

      {remainingMetadata.length > 0 && (
        <details className="mt-3 border-t border-border pt-3">
          <summary className="cursor-pointer text-[11px] font-medium text-muted">
            Other details
          </summary>
          <div className="mt-2 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {remainingMetadata.map(([key, value]) => (
              <TextRow
                key={key}
                label={key}
                value={typeof value === 'string' ? value : JSON.stringify(value)}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  )
}

function Property({
  icon,
  label,
  children,
}: {
  icon: ReactNode
  label: string
  children: ReactNode
}) {
  return (
    <div className="grid grid-cols-[18px_118px_minmax(0,1fr)] items-center gap-2.5">
      <span className="text-muted">{icon}</span>
      <span className={FIELD_LABEL}>{label}</span>
      <div className="min-w-0 justify-self-start">{children}</div>
    </div>
  )
}

function TextRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className={FIELD_LABEL}>{label}</span>
      <span className={`${FIELD_VALUE} truncate`}>{value}</span>
    </div>
  )
}

function LostSummary({
  opportunity,
  onEdit,
}: {
  opportunity: OpportunityInfo
  onEdit: () => void
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50/40 px-3 py-2.5">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-red-700/80">
          {opportunity.status === 'SKIPPED' ? 'Skipped' : 'Lost'}
        </p>
        <p className="mt-1 text-xs text-ink/80">
          {opportunity.lostReason
            ? (LOST_REASON_LABELS[opportunity.lostReason] ?? opportunity.lostReason)
            : 'No reason recorded'}
          {opportunity.lostNote ? ` · ${opportunity.lostNote}` : ''}
        </p>
      </div>
      <button
        data-manage="opportunities"
        type="button"
        onClick={onEdit}
        className="text-[11px] text-red-700 hover:underline"
      >
        Edit
      </button>
    </div>
  )
}
