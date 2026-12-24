import { useMemo, useState } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useNavigate, useLocation } from 'react-router'
import { formatCompactDuration } from '@/shared/lib/format'
import { useAuthStore } from '@/shared/lib/auth'
import { useLedMemberIds } from '@/shared/hooks/use-led-member-ids'
import { FilterBar, useFilters } from '@/shared/components/filter'
import { blockerFilterListSchema } from '@agencyos/validation'
import { BlockerFormDialog } from './blocker-form-dialog'
import { BlockerListView } from './blocker-list-view'
import { BlockerKanbanView } from './blocker-kanban-view'
import { BlockerContextMenu } from './blocker-context-menu'
import { BLOCKER_FIELDS, BLOCKER_FIELDS_NO_PROJECT } from '../filters/field-config'
import {
  useBlockerAccounts,
  useBlockerDeliverableOptions,
  useBlockerProjects,
  useBlockerStats,
  useBlockerUsers,
  useBlockersList,
  useDeleteBlocker,
} from '../hooks/use-blockers'
import { BLOCKER_ASYNC_EDITORS } from '../filters/async-editors'
import { useBlockerFilterLookups } from '../filters/use-lookups'
import { conditionsToParams } from '../filters/conditions-to-params'
import type { BlockerInfo } from '../types'

interface BlockersWorkspaceProps {
  projectId?: string
  assignedToId?: string
  embedded?: boolean
}

export function BlockersWorkspace({ projectId, assignedToId, embedded }: BlockersWorkspaceProps) {
  const { user } = useAuthStore()
  const isClient = user?.role === 'CLIENT'
  const navigate = useNavigate()
  const location = useLocation()

  const ledMemberIds = useLedMemberIds()

  const canDeleteBlocker = (b: BlockerInfo) =>
    user?.role === 'OWNER' ||
    isBdEquivalent(user?.role) ||
    (!!user && b.assignedById === user.id) ||
    ledMemberIds.has(b.assignedToId)

  const isRowEditable = (b: BlockerInfo) => {
    if (!user) return false
    if (user.role === 'OWNER' || isBdEquivalent(user.role)) return true
    if (user.role === 'BUILDER') {
      return (
        b.assignedToId === user.id || b.assignedById === user.id || ledMemberIds.has(b.assignedToId)
      )
    }
    return false
  }

  const anyEditable =
    user?.role === 'OWNER' || isBdEquivalent(user?.role) || user?.role === 'BUILDER'

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [view, setView] = useState<'list' | 'kanban'>('kanban')
  const [ctxMenu, setCtxMenu] = useState<{
    x: number
    y: number
    blocker: BlockerInfo
  } | null>(null)

  const handleContextMenu = (x: number, y: number, blocker: BlockerInfo) => {
    setCtxMenu({ x, y, blocker })
  }

  const { state, addCondition, updateCondition, removeCondition, clearConditions } = useFilters({
    schema: blockerFilterListSchema,
  })
  const lookups = useBlockerFilterLookups()
  const params = useMemo(() => {
    const conditionParams = conditionsToParams(state.conditions)
    const scoped = { ...conditionParams }
    if (projectId) scoped.projectId = projectId
    if (assignedToId) {
      scoped.assignedToId = assignedToId
      delete scoped.assignedToTeamId
    }
    return scoped
  }, [state.conditions, projectId, assignedToId])
  const filterAssignee = params.assignedToId ?? ''
  const filterTeam = params.assignedToTeamId ?? ''
  const filterProject = params.projectId ?? ''
  const filterStatus = params.status ?? ''

  const blockersQuery = useBlockersList(params)
  const usersQuery = useBlockerUsers(!isClient)
  const projectsQuery = useBlockerProjects()
  const accountsQuery = useBlockerAccounts(!isClient)
  const deliverablesQuery = useBlockerDeliverableOptions()
  const statsQuery = useBlockerStats(projectId)

  const avgResolutionMs = statsQuery.data?.avgResolutionMs ?? null

  const deleteMutation = useDeleteBlocker()

  const blockers = blockersQuery.data?.data ?? []
  const users = usersQuery.data ?? []
  const projects = projectsQuery.data ?? []
  const accounts = accountsQuery.data ?? []
  const deliverables = deliverablesQuery.data ?? []

  const handleEdit = (b: BlockerInfo) => {
    navigate(`/blockers/${b.id}`, { state: { backgroundLocation: location } })
  }

  const baseFields = projectId ? BLOCKER_FIELDS_NO_PROJECT : BLOCKER_FIELDS
  const fields =
    isClient || assignedToId ? baseFields.filter((f) => f.field !== 'assignedToId') : baseFields
  const outerClass = embedded
    ? 'flex flex-col h-full gap-6 min-h-0'
    : 'flex flex-col h-full px-4 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8 gap-6 min-h-0'
  const scrollMargin = embedded ? '' : '-mx-4 px-4 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8'

  return (
    <div className={outerClass}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {!embedded && (
          <h1
            className="text-2xl md:text-3xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Blockers
          </h1>
        )}

        <div className={`flex items-center gap-3 ${embedded ? 'ml-auto' : ''}`}>
          {avgResolutionMs != null && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-muted"
              title="Average time from reported to resolved across all resolved blockers"
            >
              Avg resolution
              <span className="font-medium text-ink">{formatCompactDuration(avgResolutionMs)}</span>
            </span>
          )}
          <div className="hidden md:flex border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => setView('list')}
              className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                view === 'list' ? 'bg-accent text-white' : 'bg-white text-ink hover:bg-gray-50'
              }`}
            >
              List
            </button>
            <button
              onClick={() => setView('kanban')}
              className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                view === 'kanban' ? 'bg-accent text-white' : 'bg-white text-ink hover:bg-gray-50'
              }`}
            >
              Kanban
            </button>
          </div>
          <button
            data-manage="blockers"
            onClick={() => setShowCreateForm(true)}
            className="bg-accent text-white hover:bg-accent/90 rounded-lg px-4 py-2 text-sm font-medium"
          >
            Report Blocker
          </button>
        </div>
      </div>

      <FilterBar
        fields={fields}
        conditions={state.conditions}
        lookups={lookups}
        asyncEditors={BLOCKER_ASYNC_EDITORS}
        onAdd={addCondition}
        onUpdate={updateCondition}
        onRemove={removeCondition}
        onClear={clearConditions}
      />

      {blockersQuery.isLoading && (
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
        </div>
      )}

      {blockersQuery.isError && (
        <div className="flex-1 flex flex-col items-center justify-center">
          <p className="text-red-500 mb-3">Failed to load blockers</p>
          <button
            onClick={() => blockersQuery.refetch()}
            className="bg-gray-100 text-ink hover:bg-gray-200 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {blockersQuery.isSuccess && view === 'list' && (
        <div className={`flex-1 min-h-0 flex flex-col ${scrollMargin}`}>
          <BlockerListView
            blockers={blockers}
            onEdit={handleEdit}
            onDelete={(id) => deleteMutation.mutate(id)}
            canDelete={canDeleteBlocker}
            isRowEditable={isRowEditable}
            anyEditable={!!anyEditable}
            filterKeys={[filterAssignee, filterProject, filterStatus]}
            hideProjectColumn={!!projectId}
            projects={projects}
            accounts={accounts}
          />
        </div>
      )}

      {blockersQuery.isSuccess && view === 'kanban' && (
        <div className={`flex-1 min-h-0 flex flex-col ${scrollMargin}`}>
          <BlockerKanbanView
            blockers={blockers}
            onEdit={handleEdit}
            onContextMenu={handleContextMenu}
            filterAssignee={filterAssignee}
            filterTeam={filterTeam}
            filterProject={filterProject}
            filterStatus={filterStatus}
          />
        </div>
      )}

      {showCreateForm && (
        <BlockerFormDialog
          blocker={null}
          users={users}
          projects={projects}
          accounts={accounts}
          deliverables={deliverables}
          onClose={() => setShowCreateForm(false)}
          lockedProjectId={projectId}
        />
      )}

      {ctxMenu && (
        <BlockerContextMenu
          blocker={ctxMenu.blocker}
          position={{ x: ctxMenu.x, y: ctxMenu.y }}
          onClose={() => setCtxMenu(null)}
          onOpen={handleEdit}
          onDelete={(id) => deleteMutation.mutate(id)}
          canDelete={canDeleteBlocker(ctxMenu.blocker)}
          filterKeys={[filterAssignee, filterProject, filterStatus]}
        />
      )}
    </div>
  )
}
