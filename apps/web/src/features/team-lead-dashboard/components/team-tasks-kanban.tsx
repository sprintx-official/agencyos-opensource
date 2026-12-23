import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { type DropResult } from '@hello-pangea/dnd'
import { toast } from 'sonner'
import { UserAvatar } from '@/shared/components/user-avatar'
import { KanbanBoard } from '@/shared/components/kanban-board'
import { formatDate } from '@/shared/lib/format'
import { KANBAN_COLUMNS, taskPriorityBadge, taskStatusBadge } from '@/shared/lib/constants'
import { daysUntil } from '@/shared/components/checklist/helpers'
import { useTeamTasks, useUpdateTaskStatus } from '../hooks/use-team-widgets'
import type { ListStatus, ScopeArgs, TaskDTO } from '../types'
import { PopoverSelect } from './popover-select'
import { KanbanSkeleton } from './skeletons'

const FILTERS: { id: ListStatus; label: string }[] = [
  { id: 'active', label: 'Not completed' },
  { id: 'completed', label: 'Completed' },
  { id: 'all', label: 'All' },
]

function dueDotClass(dueDate: string): string {
  const days = daysUntil(dueDate)
  if (days < 0) return 'bg-tag-red-text'
  if (days <= 2) return 'bg-tag-amber-text'
  return 'bg-tag-green-text'
}

function KanbanCard({ task }: { task: TaskDTO }) {
  const prio = taskPriorityBadge[task.priority] ?? taskPriorityBadge.MEDIUM
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-ink leading-snug">{task.title}</p>

      <span
        className={`inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded ${prio.bg} ${prio.text}`}
      >
        {prio.label}
      </span>

      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 min-w-0">
          <UserAvatar
            name={`${task.assignee.firstName} ${task.assignee.lastName}`}
            src={task.assignee.avatarUrl}
            userId={task.assignee.id}
            size="xs"
          />
          <span className="text-[11px] text-muted truncate">
            {task.assignee.firstName} {task.assignee.lastName}
          </span>
        </span>
        {task.dueDate && (
          <span className="flex items-center gap-1.5 shrink-0 text-[11px] text-muted">
            <span className={`w-1.5 h-1.5 rounded-full ${dueDotClass(task.dueDate)}`} />
            {formatDate(task.dueDate)}
          </span>
        )}
      </div>

      {task.project && (
        <p className="text-[11px] text-muted truncate" title={task.project.name}>
          {task.project.name}
        </p>
      )}
    </div>
  )
}

export function TeamTasksKanban({ scope }: { scope: ScopeArgs }) {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<ListStatus>('all')
  const { data, isLoading } = useTeamTasks(scope, status)
  const items = data ?? []

  const queryKey = [
    'team-lead-dashboard',
    'tasks',
    scope.teamId,
    scope.period,
    scope.date.toISOString(),
    scope.memberId ?? null,
    status,
  ] as const

  const statusMutation = useUpdateTaskStatus()

  const openTask = (id: string) =>
    navigate(`/tasks/${id}`, { state: { backgroundLocation: location } })

  const tasksByStatus = useMemo(() => {
    const map: Record<string, TaskDTO[]> = {}
    for (const col of KANBAN_COLUMNS) map[col.id] = []
    for (const t of data ?? []) {
      if (map[t.status]) map[t.status].push(t)
    }
    return map
  }, [data])

  const handleDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result
    if (!destination || destination.droppableId === source.droppableId) return
    const newStatus = destination.droppableId

    const previous = queryClient.getQueryData<TaskDTO[]>(queryKey)
    queryClient.setQueryData<TaskDTO[]>(queryKey, (old) =>
      old ? old.map((t) => (t.id === draggableId ? { ...t, status: newStatus } : t)) : old,
    )

    statusMutation.mutate(
      { id: draggableId, status: newStatus },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['team-lead-dashboard', 'tasks'] })
          queryClient.invalidateQueries({ queryKey: ['tasks'] })
        },
        onError: () => {
          queryClient.setQueryData(queryKey, previous)
          toast.error('Failed to update task status')
        },
      },
    )
  }

  return (
    <div className="bg-white border border-border rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border">
        <h2 className="text-sm font-semibold text-ink">Team tasks · {items.length}</h2>
        <PopoverSelect
          ariaLabel="Filter tasks by status"
          value={status}
          options={FILTERS}
          onChange={(id) => setStatus(id as ListStatus)}
          searchable={false}
        />
      </div>

      <div className="p-4">
        {isLoading ? (
          <KanbanSkeleton />
        ) : (
          <KanbanBoard<TaskDTO>
            columns={KANBAN_COLUMNS}
            itemsByColumn={tasksByStatus}
            getItemId={(task) => task.id}
            onDragEnd={handleDragEnd}
            containerClassName="flex gap-4 overflow-x-auto pb-1 h-[560px]"
            columnClassName="min-w-[260px] flex-1 flex flex-col min-h-0"
            getDroppableClassName={(isDraggingOver) =>
              `flex-1 min-h-0 overflow-y-auto space-y-2 rounded-lg p-2 transition-colors ${
                isDraggingOver ? 'bg-warm' : 'bg-warm/40'
              }`
            }
            renderColumnHeader={(col, colTasks) => {
              const badge = taskStatusBadge[col.id as keyof typeof taskStatusBadge]
              return (
                <div className="flex items-center gap-2 mb-3 px-1 shrink-0">
                  <span
                    className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${badge.bg} ${badge.text}`}
                  >
                    {col.label}
                  </span>
                  <span className="text-xs text-muted font-medium">{colTasks.length}</span>
                </div>
              )
            }}
            renderCard={(task) => <KanbanCard task={task} />}
            getCardClassName={(_task, snapshot) =>
              `bg-white border border-border rounded-xl shadow-sm p-3 cursor-pointer hover:shadow-md transition-shadow ${
                snapshot.isDragging ? 'shadow-lg rotate-1' : ''
              }`
            }
            onCardClick={(task, snapshot) => {
              if (!snapshot.isDragging) openTask(task.id)
            }}
            renderEmpty={() => <p className="text-xs text-muted text-center py-4">No tasks</p>}
          />
        )}
      </div>
    </div>
  )
}
