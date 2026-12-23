import { useState } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { OpportunityPipeline, MobileOpportunityList } from './components/opportunity-pipeline'
import { OpportunityContextMenu } from './components/opportunity-context-menu'
import { OpportunityInbox } from './components/opportunity-inbox'
import { OpportunityFormDialog } from './components/opportunity-form-dialog'
import { LostReasonDialog } from './components/lost-reason-dialog'
import { OpportunityListView } from './components/opportunity-list-view'
import { ViewToggle, type PipelineView } from './components/view-toggle'
import { usePipelineOpportunities } from './hooks/use-pipeline-opportunities'
import { FilterBar } from './components/filter-bar'
import { OPPORTUNITY_TABS, type OpportunityTab } from './lib/opportunity-tabs'
import { useOpportunityFilters } from './hooks/use-opportunity-filters'
import type { OpportunityInfo, OpportunityPage } from './types'
import {
  useAccountOptions,
  useAssignableUsers,
  useDeleteOpportunity,
  useInboxCount,
  useUpdateOpportunity,
  useUpdateOpportunityStatus,
} from './api'
import { OpportunityWorkspaceHeader } from './components/opportunity-workspace-header'

type Tab = OpportunityTab

export function Opportunities() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  const tabs = OPPORTUNITY_TABS
  const requestedTab = searchParams.get('tab')
  const activeTab: Tab = tabs.some((tab) => tab.id === requestedTab)
    ? (requestedTab as Tab)
    : 'pipeline'
  function setActiveTab(tab: Tab) {
    const params = new URLSearchParams(searchParams)
    if (tab === 'pipeline') params.delete('tab')
    else params.set('tab', tab)
    setSearchParams(params, { replace: true })
  }
  const [showAddForm, setShowAddForm] = useState(false)
  const [ctxMenu, setCtxMenu] = useState<{
    opportunity: OpportunityInfo
    position: { x: number; y: number }
  } | null>(null)
  const [reasonPrompt, setReasonPrompt] = useState<{
    opportunity: OpportunityInfo
    status: 'LOST' | 'SKIPPED'
  } | null>(null)

  const view: PipelineView = searchParams.get('view') === 'kanban' ? 'kanban' : 'list'
  function setView(next: PipelineView) {
    const params = new URLSearchParams(searchParams)
    if (next === 'list') params.delete('view')
    else params.set('view', next)
    setSearchParams(params, { replace: true })
  }

  const { filter, setFilter, clear, isActive } = useOpportunityFilters()
  const pipeline = usePipelineOpportunities(filter)

  const { data: bdUsers = [] } = useAssignableUsers()
  const { data: accountOptions = [] } = useAccountOptions()
  const inboxCountQuery = useInboxCount()

  const inboxCount = inboxCountQuery.data?.pagination.total ?? 0
  function invalidateLists() {
    queryClient.invalidateQueries({ queryKey: ['opportunities-pipeline'] })
    queryClient.invalidateQueries({ queryKey: ['opportunities-inbox'] })
    queryClient.invalidateQueries({ queryKey: ['opportunities-inbox-count'] })
    queryClient.invalidateQueries({ queryKey: ['opportunities-list'] })
    queryClient.invalidateQueries({ queryKey: ['fiverr-dashboard'] })
  }

  function invalidateAll() {
    invalidateLists()
    queryClient.invalidateQueries({ queryKey: ['opportunity-timeline'] })
  }

  const fieldUpdateMutation = useUpdateOpportunity({
    onSuccess: invalidateLists,
    onError: () => toast.error('Failed to update opportunity'),
  })

  async function handleFieldUpdate(id: string, data: Record<string, unknown>) {
    await fieldUpdateMutation.mutateAsync({ id, data })
    queryClient.invalidateQueries({ queryKey: ['opportunities', id] })
  }

  const statusMutation = useUpdateOpportunityStatus({
    onSuccess: (_response, variables) => {
      invalidateAll()
      queryClient.invalidateQueries({ queryKey: ['opportunities', variables.id] })
    },
    onError: () => toast.error('Failed to update status'),
  })

  const deleteMutation = useDeleteOpportunity({
    onSuccess: (_response, id) => {
      toast.success('Opportunity deleted')
      queryClient.removeQueries({ queryKey: ['opportunities', id] })
      invalidateAll()
    },
    onError: () => toast.error('Failed to delete opportunity'),
  })

  const promoteMutation = useUpdateOpportunityStatus({
    onSuccess: () => {
      toast.success('Opportunity moved to pursuing')
      invalidateAll()
    },
    onError: () => toast.error('Failed to promote opportunity'),
  })

  function findOpportunity(id: string): OpportunityInfo | undefined {
    if (ctxMenu?.opportunity.id === id) return ctxMenu.opportunity
    const fromPipeline = pipeline.allOpportunities.find((o) => o.id === id)
    if (fromPipeline) return fromPipeline
    const listCaches = queryClient.getQueriesData<OpportunityPage>({
      queryKey: ['opportunities-list'],
    })
    for (const [, data] of listCaches) {
      const found = data?.data.find((o) => o.id === id)
      if (found) return found
    }
    return undefined
  }

  function handleStatusChange(id: string, status: string) {
    if (status === 'LOST' || status === 'SKIPPED') {
      const opportunity = findOpportunity(id)
      if (!opportunity) {
        toast.error('Could not load opportunity to update status')
        return
      }
      setReasonPrompt({ opportunity, status })
      return
    }
    statusMutation.mutate({ id, status })
  }

  function handleClick(opportunity: OpportunityInfo) {
    navigate(`/opportunities/${opportunity.id}`, { state: { backgroundLocation: location } })
  }

  function handleContextMenu(e: React.MouseEvent, opportunity: OpportunityInfo) {
    e.preventDefault()
    setCtxMenu({
      opportunity,
      position: { x: e.clientX, y: e.clientY },
    })
  }

  return (
    <div className="space-y-6">
      <OpportunityWorkspaceHeader
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        inboxCount={inboxCount}
        canAdd={user?.role === 'OWNER' || isBdEquivalent(user?.role)}
        onAdd={() => setShowAddForm(true)}
      />

      {activeTab === 'pipeline' && (
        <>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex-1 min-w-0">
              <FilterBar filter={filter} setFilter={setFilter} clear={clear} isActive={isActive} />
            </div>
            <ViewToggle value={view} onChange={setView} />
          </div>

          {view === 'kanban' && pipeline.isLoading && (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
            </div>
          )}

          {view === 'kanban' && pipeline.isError && (
            <div className="text-center py-16 text-red-500">
              <p className="text-sm">Failed to load opportunities.</p>
            </div>
          )}

          {view === 'kanban' && !pipeline.isLoading && !pipeline.isError && (
            <>
              <div
                className="hidden md:block"
                onContextMenu={(e) => {
                  const card = (e.target as HTMLElement).closest('.kanban-card')
                  if (!card) return
                  const id = card
                    .querySelector('[data-opportunity-id]')
                    ?.getAttribute('data-opportunity-id')
                  const opportunity = pipeline.allOpportunities.find((o) => o.id === id)
                  if (opportunity) handleContextMenu(e, opportunity)
                }}
              >
                <OpportunityPipeline
                  columns={pipeline.columns}
                  allOpportunities={pipeline.allOpportunities}
                  typeFilter={filter.type}
                  statusFilter={filter.status}
                  onStatusChange={handleStatusChange}
                  onOpportunityClick={handleClick}
                  onAssigneeChange={(id, userId) => handleFieldUpdate(id, { assignedToId: userId })}
                />
              </div>

              <div className="md:hidden">
                <MobileOpportunityList
                  columns={pipeline.columns}
                  typeFilter={filter.type}
                  statusFilter={filter.status}
                  onOpportunityClick={handleClick}
                  onAssigneeChange={(id, userId) => handleFieldUpdate(id, { assignedToId: userId })}
                />
              </div>

              {pipeline.allOpportunities.length === 0 && (
                <div className="text-center py-16 text-muted">
                  <p className="text-lg mb-1">No opportunities in pipeline</p>
                  <p className="text-sm">
                    Promote opportunities from the Inbox or add one manually.
                  </p>
                </div>
              )}
            </>
          )}

          {view === 'list' && (
            <OpportunityListView
              filter={filter}
              onFieldUpdate={handleFieldUpdate}
              onStatusChange={handleStatusChange}
              onDelete={(id) => deleteMutation.mutate(id)}
              onOpenDetail={handleClick}
              bdUsers={bdUsers}
              accounts={accountOptions}
            />
          )}
        </>
      )}

      {activeTab === 'inbox' && (
        <OpportunityInbox
          onPromote={(id) => promoteMutation.mutate({ id, status: 'PURSUING' })}
          onOpportunityClick={handleClick}
        />
      )}

      {showAddForm && <OpportunityFormDialog onClose={() => setShowAddForm(false)} />}

      {ctxMenu && (
        <OpportunityContextMenu
          opportunity={ctxMenu.opportunity}
          position={ctxMenu.position}
          onClose={() => setCtxMenu(null)}
          onStatusChange={handleStatusChange}
          onDelete={(id) => deleteMutation.mutate(id)}
          onOpenDetail={handleClick}
        />
      )}

      {reasonPrompt && (
        <LostReasonDialog
          mode={reasonPrompt.status === 'SKIPPED' ? 'skipped' : 'lost'}
          opportunityTitle={reasonPrompt.opportunity.title}
          initialReason={reasonPrompt.opportunity.lostReason}
          initialNote={reasonPrompt.opportunity.lostNote}
          isSubmitting={statusMutation.isPending}
          onCancel={() => setReasonPrompt(null)}
          onConfirm={({ lostReason, lostNote }) => {
            statusMutation.mutate(
              {
                id: reasonPrompt.opportunity.id,
                status: reasonPrompt.status,
                lostReason,
                lostNote,
              },
              {
                onSuccess: () => {
                  setReasonPrompt(null)
                },
              },
            )
          }}
        />
      )}
    </div>
  )
}
