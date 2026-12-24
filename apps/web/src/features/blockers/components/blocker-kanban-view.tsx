import { useCanManage } from '@/shared/lib/access'
import { useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import { toast } from 'sonner'
import { UserAvatar } from '@/shared/components/user-avatar'
import { BLOCKER_KANBAN_COLUMNS } from '@/shared/lib/constants'
import {
  BLOCKER_STATUS_BADGE,
  blockerListLabel,
  dueDateCardAccent,
  dueDateUrgency,
} from '../blockers.utils'
import { formatDate } from '@/shared/lib/format'
import { useUpdateBlockerStatus } from '../hooks/use-blockers'
import type { BlockerInfo } from '../types'

function BlockerCard({ blocker }: { blocker: BlockerInfo }) {
  const assigneeName = blocker.assignedTo
    ? `${blocker.assignedTo.firstName} ${blocker.assignedTo.lastName}`
    : ''
  const urgency = dueDateUrgency(blocker.dueDate)
  const titleText = blockerListLabel(blocker, 60)

  return (
    <div className="flex items-start gap-2">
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

      <div className="flex-1 min-w-0 space-y-2">
        <p className="text-sm font-medium text-ink leading-snug line-clamp-2">{titleText}</p>

        {blocker.blockerFrom && (
          <p className="text-[11px] text-muted truncate">from {blocker.blockerFrom}</p>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            {assigneeName && (
              <>
                <UserAvatar name={assigneeName} src={blocker.assignedTo?.avatarUrl} size="sm" />
                <span className="text-xs text-muted truncate">{assigneeName}</span>
              </>
            )}
          </div>

          {blocker.dueDate && (
            <span className={`text-[11px] flex items-center gap-1 ${urgency.className}`}>
              {urgency.label && (
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full ${urgency.className.includes('red') ? 'bg-tag-red-text' : 'bg-tag-amber-text'}`}
                />
              )}
              {formatDate(blocker.dueDate)}
            </span>
          )}
        </div>

        {blocker.project && (
          <p className="text-[11px] text-muted truncate">{blocker.project.name}</p>
        )}
      </div>
    </div>
  )
}

interface BlockerKanbanViewProps {
  blockers: BlockerInfo[]
  onEdit: (blocker: BlockerInfo) => void
  onContextMenu?: (x: number, y: number, blocker: BlockerInfo) => void
  filterAssignee?: string
  filterTeam?: string
  filterProject?: string
  filterStatus?: string
}

export function BlockerKanbanView({
  blockers,
  onEdit,
  onContextMenu,
  filterAssignee = '',
  filterTeam = '',
  filterProject = '',
  filterStatus = '',
}: BlockerKanbanViewProps) {
  const canManage = useCanManage('blockers')
  const handleContextMenu = onContextMenu ?? (() => {})
  const queryClient = useQueryClient()
  const queryKey = ['blockers', filterAssignee, filterTeam, filterProject, filterStatus]

  const statusMutation = useUpdateBlockerStatus()

  const handleDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result
    if (!destination || destination.droppableId === source.droppableId) return

    const newStatus = destination.droppableId as BlockerInfo['status']
    const previous = queryClient.getQueryData(queryKey)

    queryClient.setQueryData(queryKey, (old: { data: BlockerInfo[] } | undefined) => {
      if (!old) return old
      return {
        ...old,
        data: old.data.map((b) => (b.id === draggableId ? { ...b, status: newStatus } : b)),
      }
    })

    statusMutation.mutate(
      { id: draggableId, status: newStatus },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey })
          queryClient.invalidateQueries({ queryKey: ['blockers', 'stats'] })
        },
        onError: () => {
          queryClient.setQueryData(queryKey, previous)
          toast.error('Failed to update blocker status')
        },
      },
    )
  }

  const blockersByStatus = useMemo(() => {
    const map: Record<string, BlockerInfo[]> = {}
    for (const col of BLOCKER_KANBAN_COLUMNS) map[col.id] = []
    for (const b of blockers) {
      if (map[b.status]) map[b.status].push(b)
    }
    return map
  }, [blockers])

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4 h-full">
        {BLOCKER_KANBAN_COLUMNS.map((col) => {
          const colBlockers = blockersByStatus[col.id] ?? []
          const badge = BLOCKER_STATUS_BADGE[col.id]

          return (
            <div key={col.id} className="min-w-[280px] flex-1 flex flex-col min-h-0">
              <div className="flex items-center gap-2 mb-3 px-1 shrink-0">
                <span
                  className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${badge.bg} ${badge.text}`}
                >
                  {col.label}
                </span>
                <span className="text-xs text-muted font-medium">{colBlockers.length}</span>
              </div>

              <Droppable droppableId={col.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`flex-1 min-h-0 overflow-y-auto space-y-2 rounded-lg p-2 transition-colors ${
                      snapshot.isDraggingOver ? 'bg-gray-100' : 'bg-gray-50/50'
                    }`}
                  >
                    {colBlockers.map((blocker, index) => {
                      const accent = dueDateCardAccent(blocker.dueDate, blocker.status)
                      const accentClass =
                        accent === 'overdue'
                          ? 'border-l-4 border-l-tag-red-text'
                          : accent === 'dueToday'
                            ? 'border-l-4 border-l-tag-amber-text'
                            : ''
                      return (
                        <Draggable
                          key={blocker.id}
                          draggableId={blocker.id}
                          index={index}
                          isDragDisabled={!canManage}
                        >
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              onClick={() => {
                                if (!snapshot.isDragging) onEdit(blocker)
                              }}
                              onContextMenu={(e) => {
                                e.preventDefault()
                                handleContextMenu(e.clientX, e.clientY, blocker)
                              }}
                              className={`group kanban-card bg-white border border-border rounded-xl shadow-sm p-3 cursor-pointer hover:shadow-md transition-shadow ${accentClass} ${
                                snapshot.isDragging ? 'shadow-lg rotate-1' : ''
                              }`}
                            >
                              <BlockerCard blocker={blocker} />
                            </div>
                          )}
                        </Draggable>
                      )
                    })}
                    {colBlockers.length === 0 && (
                      <p className="text-xs text-muted text-center py-4">No blockers</p>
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
