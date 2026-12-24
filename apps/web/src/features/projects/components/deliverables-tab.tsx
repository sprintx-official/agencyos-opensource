import { useMemo, useState } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useDeleteDeliverable } from '../api/deliverables'
import { FilterBar, useFilters } from '@/shared/components/filter'
import { deliverableFilterListSchema } from '@agencyos/validation'
import { type DeliverableWithRefs } from './deliverable-card'
import { DeliverableKanbanView } from './deliverable-kanban-view'
import { ProjectDeliverableListView } from './project-deliverable-list-view'
import { DELIVERABLE_FIELDS } from './deliverables-tab-filters/field-config'
import { DELIVERABLE_ASYNC_EDITORS } from './deliverables-tab-filters/async-editors'
import { useDeliverableFilterLookups } from './deliverables-tab-filters/use-lookups'
import { conditionsToPredicate } from './deliverables-tab-filters/conditions-to-predicate'
import type { DeliverableInfo, Project, ProjectMemberInfo } from '@agencyos/types'

interface DeliverablesTabProps {
  projectId: string
  projectName: string
  projectAccount?: { id: string; name: string }
  deliverables: DeliverableWithRefs[]
  members: ProjectMemberInfo[]
  userRole?: string
  onAdd: () => void
  onEdit: (d: DeliverableInfo) => void
  onViewDetail: (id: string) => void
}

export function DeliverablesTab({
  projectId,
  projectName,
  projectAccount,
  deliverables,
  members,
  userRole,
  onAdd,
  onEdit,
  onViewDetail,
}: DeliverablesTabProps) {
  const queryClient = useQueryClient()
  const [view, setView] = useState<'list' | 'kanban'>('list')

  const { state, addCondition, updateCondition, removeCondition, clearConditions } = useFilters({
    schema: deliverableFilterListSchema,
    paramKey: 'df',
  })
  const lookups = useDeliverableFilterLookups()
  const predicate = useMemo(() => conditionsToPredicate(state.conditions), [state.conditions])

  const projectKey = ['projects', projectId] as const

  const deleteMutation = useDeleteDeliverable(projectId, {
    onMutate: async (deliverableId: string) => {
      await queryClient.cancelQueries({ queryKey: projectKey })
      const previous = queryClient.getQueryData<Project>(projectKey)
      queryClient.setQueryData<Project | undefined>(projectKey, (old) => {
        if (!old?.deliverables) return old
        return {
          ...old,
          deliverables: old.deliverables.filter((d) => d.id !== deliverableId),
        }
      })
      return { previous }
    },
    onError: (_err, _deliverableId, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(projectKey, ctx.previous)
      toast.error('Failed to delete deliverable')
    },
    onSuccess: () => {
      toast.success('Deliverable deleted')
    },
    onSettled: (_data, _err, deliverableId) => {
      queryClient.invalidateQueries({ queryKey: projectKey })
      queryClient.invalidateQueries({ queryKey: ['deliverables-list'] })
      queryClient.removeQueries({ queryKey: ['deliverable', deliverableId] })
    },
  })

  const editable = userRole === 'OWNER' || isBdEquivalent(userRole)
  const canDelete = () => editable

  const filtered = useMemo(() => deliverables.filter(predicate), [deliverables, predicate])
  const kanbanOrdered = useMemo(() => [...filtered].sort((a, b) => a.order - b.order), [filtered])

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between mb-4 gap-3">
        <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
          Deliverables
        </h3>
        <div className="flex items-center gap-3">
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
          {(userRole === 'OWNER' || isBdEquivalent(userRole)) && (
            <button
              data-manage="projects"
              onClick={onAdd}
              className="flex items-center gap-2 px-4 py-2 bg-ink text-surface text-sm font-medium rounded-lg hover:bg-accent transition-colors"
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
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Add Deliverable
            </button>
          )}
        </div>
      </div>

      <div className="mb-4">
        <FilterBar
          fields={DELIVERABLE_FIELDS}
          conditions={state.conditions}
          lookups={lookups}
          asyncEditors={DELIVERABLE_ASYNC_EDITORS}
          onAdd={addCondition}
          onUpdate={updateCondition}
          onRemove={removeCondition}
          onClear={clearConditions}
        />
      </div>

      {view === 'list' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <ProjectDeliverableListView
            deliverables={filtered}
            projectId={projectId}
            projectName={projectName}
            projectAccount={projectAccount}
            editable={editable}
            onEdit={onEdit}
            onViewDetail={onViewDetail}
            onDelete={(id) => deleteMutation.mutate(id)}
            canDelete={canDelete}
          />
        </div>
      ) : (
        <DeliverableKanbanView
          projectId={projectId}
          deliverables={kanbanOrdered}
          members={members}
          userRole={userRole}
          onViewDetail={onViewDetail}
        />
      )}
    </div>
  )
}
