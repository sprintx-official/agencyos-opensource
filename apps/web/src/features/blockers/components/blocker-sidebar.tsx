import { CreatableSelect } from '@/shared/components/creatable-select'
import { formatCompactDuration } from '@/shared/lib/format'
import { ActivityTab } from './activity-tab'
import type { BlockerInfo, ProjectOption, AccountRef, BlockerDeliverableOption } from '../types'

interface BlockerSidebarProps {
  blocker: BlockerInfo
  projects: ProjectOption[]
  accounts: AccountRef[]
  deliverables: BlockerDeliverableOption[]
  onFieldChange: (key: string, value: unknown) => void
  canEdit: boolean
}

const FIELD_LABEL = 'text-[11px] font-medium text-muted mb-1'
const SECTION_LABEL = 'text-[10px] font-semibold text-muted uppercase tracking-[0.08em] mb-2.5'
const NONE = { value: '', label: 'None' }

type Opt = { value: string; label: string; subtitle?: string }

function withCurrent(opts: Opt[], current: { id: string; name: string } | null | undefined): Opt[] {
  if (current && !opts.some((o) => o.value === current.id)) {
    return [...opts, { value: current.id, label: current.name }]
  }
  return opts
}

function formatDateLong(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function BlockerSidebar({
  blocker,
  projects,
  accounts,
  deliverables,
  onFieldChange,
  canEdit,
}: BlockerSidebarProps) {
  const handleDeliverableChange = (id: string) => {
    onFieldChange('deliverableId', id || null)
    const match = deliverables.find((d) => d.id === id)
    if (match) {
      onFieldChange('projectId', match.projectId)
      onFieldChange('accountId', match.accountId)
    }
  }

  const handleProjectChange = (id: string) => {
    const selectedDeliverable = deliverables.find((d) => d.id === blocker.deliverableId)
    if (selectedDeliverable && selectedDeliverable.projectId !== id) {
      onFieldChange('deliverableId', null)
    }
    onFieldChange('projectId', id || null)
    const match = projects.find((p) => p.id === id)
    if (match) onFieldChange('accountId', match.accountId)
  }

  const handleAccountChange = (id: string) => {
    const selectedDeliverable = deliverables.find((d) => d.id === blocker.deliverableId)
    if (selectedDeliverable && selectedDeliverable.accountId !== id) {
      onFieldChange('deliverableId', null)
    }
    onFieldChange('accountId', id || null)
  }

  const ageEnd = blocker.resolvedAt ? new Date(blocker.resolvedAt).getTime() : Date.now()
  const ageMs = ageEnd - new Date(blocker.createdAt).getTime()

  const deliverableOptions = [
    NONE,
    ...withCurrent(
      deliverables.map((d) => ({ value: d.id, label: d.name, subtitle: d.projectName })),
      blocker.deliverable,
    ),
  ]
  const projectOptions = [
    NONE,
    ...withCurrent(
      projects.map((p) => ({ value: p.id, label: p.name })),
      blocker.project,
    ),
  ]
  const accountOptions = [
    NONE,
    ...withCurrent(
      accounts.map((a) => ({ value: a.id, label: a.name })),
      blocker.account,
    ),
  ]

  return (
    <div className="flex flex-col h-full">
      <div className="pb-4 space-y-3">
        <p className={SECTION_LABEL}>Details</p>
        <div>
          <p className={FIELD_LABEL}>Deliverable</p>
          <CreatableSelect
            options={deliverableOptions}
            value={blocker.deliverableId ?? ''}
            onChange={handleDeliverableChange}
            placeholder="None"
            disabled={!canEdit}
          />
        </div>
        <div>
          <p className={FIELD_LABEL}>Project</p>
          <CreatableSelect
            options={projectOptions}
            value={blocker.projectId ?? ''}
            onChange={handleProjectChange}
            placeholder="None"
            disabled={!canEdit}
          />
        </div>
        <div>
          <p className={FIELD_LABEL}>Account</p>
          <CreatableSelect
            options={accountOptions}
            value={blocker.accountId ?? ''}
            onChange={handleAccountChange}
            placeholder="None"
            disabled={!canEdit}
          />
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] font-medium text-muted">Reported</span>
          <span className="text-xs font-medium text-ink" title={formatDateLong(blocker.createdAt)}>
            {formatDateLong(blocker.createdAt)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-muted">
            {blocker.resolvedAt ? 'Time to resolve' : 'Age'}
          </span>
          <span className="text-xs font-medium text-ink">{formatCompactDuration(ageMs)}</span>
        </div>
        {blocker.resolvedAt && (
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted">Resolved</span>
            <span className="text-xs font-medium text-tag-green-text">
              {formatDateLong(blocker.resolvedAt)}
            </span>
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-border flex flex-col min-h-0 flex-1">
        <p className={SECTION_LABEL}>Activity</p>
        <div className="overflow-y-auto -mx-1 px-1 flex-1">
          <ActivityTab blockerId={blocker.id} />
        </div>
      </div>
    </div>
  )
}
