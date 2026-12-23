import { useState } from 'react'
import type { ListStatus } from '../types'
import { useTeamDeliverableList, useTeamProjects } from '../hooks/use-team-widgets'
import { RowsSkeleton } from './skeletons'
import { PopoverSelect, type PopoverSelectOption } from './popover-select'
import { DeliverableRow } from './deliverable-row'
import { ProjectRow } from './project-row'

type View = 'projects' | 'deliverables'

const VIEWS: { key: View; label: string }[] = [
  { key: 'projects', label: 'Projects' },
  { key: 'deliverables', label: 'Deliverables' },
]

const STATUS_OPTIONS: PopoverSelectOption[] = [
  { id: 'active', label: 'Not completed' },
  { id: 'completed', label: 'Completed' },
  { id: 'all', label: 'All' },
]

export function PortfolioCard({
  teamId,
  teamName,
  memberId,
  className = '',
}: {
  teamId: string
  teamName?: string
  memberId?: string | null
  className?: string
}) {
  const [view, setView] = useState<View>('deliverables')
  const [status, setStatus] = useState<ListStatus>('active')

  const deliverables = useTeamDeliverableList({
    teamId,
    status,
    memberId,
    enabled: view === 'deliverables',
  })
  const projects = useTeamProjects({ teamId, status, memberId, enabled: view === 'projects' })

  const isLoading = view === 'deliverables' ? deliverables.isLoading : projects.isLoading
  const deliverableItems = deliverables.data ?? []
  const projectItems = projects.data ?? []
  const isEmpty =
    !isLoading &&
    (view === 'deliverables' ? deliverableItems.length === 0 : projectItems.length === 0)

  return (
    <div className={`bg-white border border-border rounded-xl flex flex-col min-h-0 ${className}`}>
      <div className="px-5 py-3.5 border-b border-border">
        <h2 className="text-sm font-semibold text-ink">
          {teamName ? `${teamName} ` : ''}Projects &amp; Deliverables
        </h2>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center border border-border rounded-lg overflow-hidden divide-x divide-border">
            {VIEWS.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setView(v.key)}
                className={`px-3 h-8 text-xs font-medium transition-colors ${
                  view === v.key ? 'bg-accent text-white' : 'bg-white text-ink hover:bg-warm'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <PopoverSelect
            ariaLabel="Filter by status"
            value={status}
            options={STATUS_OPTIONS}
            onChange={(id) => setStatus(id as ListStatus)}
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto max-h-[860px] lg:max-h-none">
        {isLoading ? (
          <div className="p-5">
            <RowsSkeleton rows={5} />
          </div>
        ) : isEmpty ? (
          <p className="text-sm text-muted py-12 text-center">
            No {view === 'deliverables' ? 'deliverables' : 'projects'} to show
          </p>
        ) : view === 'deliverables' ? (
          deliverableItems.map((d) => <DeliverableRow key={d.id} item={d} />)
        ) : (
          <>
            <div className="grid grid-cols-[2fr_1fr] md:grid-cols-[2fr_1fr_1.2fr] gap-4 px-5 py-2.5 border-b border-border bg-surface sticky top-0 z-10">
              <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Project</p>
              <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Status</p>
              <p className="hidden md:block text-[11px] text-muted uppercase tracking-wider font-medium">
                Deliverables
              </p>
            </div>
            {projectItems.map((p) => (
              <ProjectRow key={p.id} project={p} />
            ))}
          </>
        )}
      </div>
    </div>
  )
}
