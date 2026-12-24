import { useCanManage } from '@/shared/lib/access'
import { useMemo } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useQueryClient } from '@tanstack/react-query'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import { toast } from 'sonner'
import { useUpdateDeliverable } from '../api/deliverables'
import { UserAvatar } from '@/shared/components/user-avatar'
import { DELIVERABLE_KANBAN_COLUMNS, deliverableStatusColors } from '@/shared/lib/constants'
import type { DeliverableInfo, ProjectMemberInfo } from '@agencyos/types'
import type { DeliverableWithRefs } from './deliverable-card'

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return null
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

function getDeadlineStyle(dateStr: string | null | undefined): {
  className: string
  icon: boolean
} {
  if (!dateStr) return { className: 'text-muted', icon: false }
  const now = new Date()
  const deadline = new Date(dateStr)
  const hoursUntil = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60)

  if (hoursUntil < 24) return { className: 'text-red-600 font-medium', icon: true }
  if (hoursUntil < 48) return { className: 'text-amber-600', icon: false }
  return { className: 'text-muted', icon: false }
}

interface DeliverableKanbanCardProps {
  deliverable: DeliverableWithRefs
  members: ProjectMemberInfo[]
  canDrag: boolean
}

function DeliverableKanbanCard({ deliverable, members, canDrag }: DeliverableKanbanCardProps) {
  const deadlineInfo = getDeadlineStyle(deliverable.realDeadline)
  const assignedMember = members.find((m) => m.userId === deliverable.assignedToId)
  const assignedName = assignedMember?.user
    ? `${assignedMember.user.firstName} ${assignedMember.user.lastName}`
    : deliverable.assignedTo
      ? `${deliverable.assignedTo.firstName} ${deliverable.assignedTo.lastName}`
      : null

  return (
    <div className="flex items-start gap-2">
      {canDrag && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity text-muted cursor-grab flex-shrink-0 mt-1">
          <svg width="6" height="14" viewBox="0 0 6 14" fill="currentColor">
            <circle cx="1.5" cy="1.5" r="1.5" />
            <circle cx="4.5" cy="1.5" r="1.5" />
            <circle cx="1.5" cy="5.5" r="1.5" />
            <circle cx="4.5" cy="5.5" r="1.5" />
            <circle cx="1.5" cy="9.5" r="1.5" />
            <circle cx="4.5" cy="9.5" r="1.5" />
            <circle cx="1.5" cy="13.5" r="1.5" />
            <circle cx="4.5" cy="13.5" r="1.5" />
          </svg>
        </div>
      )}

      <div className="flex-1 min-w-0 space-y-2">
        <p className="text-sm font-medium text-ink leading-snug line-clamp-2">{deliverable.name}</p>

        <div className="flex items-center gap-2 flex-wrap">
          {deliverable.realDeadline && (
            <span className={`text-[11px] flex items-center gap-1 ${deadlineInfo.className}`}>
              {deadlineInfo.icon && <span>&#9888;</span>}
              {formatDate(deliverable.realDeadline)}
            </span>
          )}
          {deliverable.revisionCount > 0 && (
            <span className="px-1.5 py-0.5 bg-tag-amber text-tag-amber-text rounded-full text-[10px] font-medium">
              {deliverable.revisionCount} rev
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {assignedName ? (
              <>
                <UserAvatar
                  name={assignedName}
                  src={assignedMember?.user?.avatarUrl ?? deliverable.assignedTo?.avatarUrl}
                  userId={assignedMember?.user?.id ?? deliverable.assignedTo?.id}
                  size="sm"
                />
                <span className="text-xs text-muted truncate">{assignedName}</span>
              </>
            ) : (
              <span className="text-muted italic text-[11px]">Unassigned</span>
            )}
          </div>
          <span className="text-[10px] px-1.5 py-0.5 bg-warm rounded font-medium shrink-0">
            {deliverable.billingType === 'FIXED' ? 'Fixed' : 'Hourly'}
          </span>
        </div>
      </div>
    </div>
  )
}

interface DeliverableKanbanViewProps {
  projectId: string
  deliverables: DeliverableWithRefs[]
  members: ProjectMemberInfo[]
  userRole?: string
  onViewDetail: (deliverableId: string) => void
}

type ProjectCache = { deliverables?: DeliverableInfo[] } & Record<string, unknown>

export function DeliverableKanbanView({
  projectId,
  deliverables,
  members,
  userRole,
  onViewDetail,
}: DeliverableKanbanViewProps) {
  const canManage = useCanManage('projects')
  const queryClient = useQueryClient()
  const canDrag = canManage && (userRole === 'OWNER' || isBdEquivalent(userRole))
  const projectKey = ['projects', projectId]

  const statusMutation = useUpdateDeliverable(projectId)

  const handleDragEnd = (result: DropResult) => {
    if (!canDrag) return
    const { destination, source, draggableId } = result
    if (!destination || destination.droppableId === source.droppableId) return

    const newStatus = destination.droppableId as DeliverableInfo['status']
    const previous = queryClient.getQueryData<ProjectCache>(projectKey)

    queryClient.setQueryData<ProjectCache>(projectKey, (old) => {
      if (!old?.deliverables) return old
      return {
        ...old,
        deliverables: old.deliverables.map((d) =>
          d.id === draggableId ? { ...d, status: newStatus } : d,
        ),
      }
    })

    statusMutation.mutate(
      { id: draggableId, fields: { status: newStatus } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: projectKey })
          queryClient.invalidateQueries({ queryKey: ['deliverables-list'] })
        },
        onError: () => {
          if (previous) queryClient.setQueryData(projectKey, previous)
          toast.error('Failed to update deliverable status')
        },
      },
    )
  }

  const deliverablesByStatus = useMemo(() => {
    const map: Record<string, DeliverableWithRefs[]> = {}
    for (const col of DELIVERABLE_KANBAN_COLUMNS) map[col.id] = []
    const sorted = [...deliverables].sort((a, b) => a.order - b.order)
    for (const d of sorted) {
      if (map[d.status]) map[d.status].push(d)
    }
    return map
  }, [deliverables])

  // Parent (project-detail) does not provide a flex-h-full wrapper around DeliverablesTab,
  // so we set min-h here rather than rely on flex-1.
  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4 min-h-[500px]">
        {DELIVERABLE_KANBAN_COLUMNS.map((col) => {
          const colDeliverables = deliverablesByStatus[col.id] ?? []
          const badge = deliverableStatusColors[col.id] ?? deliverableStatusColors.PENDING

          return (
            <div key={col.id} className="min-w-[280px] flex-1 flex flex-col min-h-0">
              <div className="flex items-center gap-2 mb-3 px-1 shrink-0">
                <span
                  className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${badge.bg} ${badge.text}`}
                >
                  {col.label}
                </span>
                <span className="text-xs text-muted font-medium">{colDeliverables.length}</span>
              </div>

              <Droppable droppableId={col.id} isDropDisabled={!canDrag}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`flex-1 min-h-[200px] overflow-y-auto space-y-2 rounded-lg p-2 transition-colors ${
                      snapshot.isDraggingOver ? 'bg-gray-100' : 'bg-gray-50/50'
                    }`}
                  >
                    {colDeliverables.map((deliverable, index) => (
                      <Draggable
                        key={deliverable.id}
                        draggableId={deliverable.id}
                        index={index}
                        isDragDisabled={!canDrag}
                      >
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            onClick={() => {
                              if (!snapshot.isDragging) onViewDetail(deliverable.id)
                            }}
                            className={`group kanban-card bg-white border border-border rounded-xl shadow-sm p-3 cursor-pointer hover:shadow-md transition-shadow ${
                              snapshot.isDragging ? 'shadow-lg rotate-1' : ''
                            }`}
                          >
                            <DeliverableKanbanCard
                              deliverable={deliverable}
                              members={members}
                              canDrag={canDrag}
                            />
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {colDeliverables.length === 0 && (
                      <p className="text-xs text-muted text-center py-4">No deliverables</p>
                    )}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          )
        })}
      </div>
    </DragDropContext>
  )
}
