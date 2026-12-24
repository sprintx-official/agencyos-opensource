import { useMemo, useState, type CSSProperties } from 'react'
import { useQueryClient, useMutation } from '@tanstack/react-query'
import { type DropResult } from '@hello-pangea/dnd'
import type { TaskStatus } from '@agencyos/types'
import { toast } from 'sonner'
import { CheckCircle2, Circle, Clock3, Eye, Plus } from 'lucide-react'
import { updateTask } from '../api'
import { useProjectsListQuery } from '../hooks/use-task-queries'
import { KanbanBoard } from '@/shared/components/kanban-board'
import { KANBAN_COLUMNS } from '@/shared/lib/constants'
import type { TaskInfo } from '../types'
import { InlineKanbanTaskCard } from './inline-kanban-task-card'
import { projectOptions } from './kanban-card-options'

const COL_ACCENT: Record<string, string> = {
  TODO: '#94a3b8',
  IN_PROGRESS: '#f59e0b',
  IN_REVIEW: '#a855f7',
  DONE: '#10b981',
}

const COL_ICON: Record<string, React.ReactNode> = {
  TODO: <Circle size={13} />,
  IN_PROGRESS: <Clock3 size={13} />,
  IN_REVIEW: <Eye size={13} />,
  DONE: <CheckCircle2 size={13} />,
}

const KANBAN_COLUMN_PAGE_SIZE = 30
const RECENT_DONE_MS = 7 * 24 * 60 * 60 * 1000

function isRecentlyDone(task: TaskInfo, cutoff: number) {
  const stamp = Date.parse(task.completedAt ?? task.updatedAt)
  return Number.isNaN(stamp) || stamp >= cutoff
}

interface KanbanViewProps {
  tasks: TaskInfo[]
  onEdit: (task: TaskInfo) => void
  onContextMenu?: (x: number, y: number, task: TaskInfo) => void
  onAddTask?: (status: TaskStatus) => void
  columnPagination?: Record<string, { total: number; hasMore: boolean }>
  onLoadMoreStatus?: (status: string) => void
  loadingMoreStatus?: string | null
  readOnly?: boolean
  canEditTask?: (task: TaskInfo) => boolean
}

type TaskCacheData =
  | { data?: TaskInfo[] }
  | { data?: Record<string, { tasks: TaskInfo[]; pagination?: unknown }> }

function updateTaskInCache(
  old: TaskCacheData | undefined,
  taskId: string,
  data: Record<string, unknown>,
) {
  if (!old || !old.data) return old
  if (Array.isArray(old.data)) {
    return {
      ...old,
      data: old.data.map((task) =>
        task.id === taskId ? ({ ...task, ...data } as TaskInfo) : task,
      ),
    }
  }

  return {
    ...old,
    data: Object.fromEntries(
      Object.entries(old.data).map(([columnStatus, column]) => [
        columnStatus,
        {
          ...column,
          tasks: column.tasks.map((task) =>
            task.id === taskId ? ({ ...task, ...data } as TaskInfo) : task,
          ),
        },
      ]),
    ),
  }
}

export function KanbanView({
  tasks,
  onEdit,
  onContextMenu,
  onAddTask,
  columnPagination,
  onLoadMoreStatus,
  loadingMoreStatus,
  readOnly = false,
  canEditTask = () => !readOnly,
}: KanbanViewProps) {
  const handleContextMenu = onContextMenu ?? (() => {})
  const queryClient = useQueryClient()
  const [visibleByStatus, setVisibleByStatus] = useState<Record<string, number>>({})
  const [showAllDone, setShowAllDone] = useState(false)

  const projectsQuery = useProjectsListQuery()
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      updateTask(id, data),
  })

  const handleDragEnd = (result: DropResult) => {
    if (readOnly) return
    const { destination, source, draggableId } = result
    if (!destination || destination.droppableId === source.droppableId) return
    const task = tasks.find((candidate) => candidate.id === draggableId)
    if (!task || !canEditTask(task)) return

    const newStatus = destination.droppableId

    void queryClient.cancelQueries({ queryKey: ['tasks'], exact: false })
    const snapshots = queryClient.getQueriesData<TaskCacheData>({
      queryKey: ['tasks'],
      exact: false,
    })
    queryClient.setQueriesData(
      { queryKey: ['tasks'], exact: false },
      (old: TaskCacheData | undefined) =>
        updateTaskInCache(old, draggableId, { status: newStatus }),
    )

    updateMutation.mutate(
      { id: draggableId, data: { status: newStatus } },
      {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
        onError: () => {
          snapshots.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data))
          toast.error('Failed to update task status')
        },
      },
    )
  }

  const handleCardSave = async (id: string, data: Record<string, unknown>) => {
    await queryClient.cancelQueries({ queryKey: ['tasks'], exact: false })
    const snapshots = queryClient.getQueriesData<TaskCacheData>({
      queryKey: ['tasks'],
      exact: false,
    })
    queryClient.setQueriesData(
      { queryKey: ['tasks'], exact: false },
      (old: TaskCacheData | undefined) => updateTaskInCache(old, id, data),
    )
    try {
      await updateTask(id, data)
      await queryClient.invalidateQueries({ queryKey: ['tasks'] })
    } catch {
      snapshots.forEach(([queryKey, value]) => queryClient.setQueryData(queryKey, value))
      toast.error('Failed to update task')
    }
  }

  const handleTagsChanged = () => queryClient.invalidateQueries({ queryKey: ['tasks'] })

  const tasksByStatus = useMemo(() => {
    const map: Record<string, TaskInfo[]> = {}
    for (const col of KANBAN_COLUMNS) map[col.id] = []
    for (const t of tasks) {
      if (map[t.status]) map[t.status].push(t)
    }
    return map
  }, [tasks])

  const columnMeta = useMemo(() => {
    const map: Record<
      string,
      {
        colTasks: TaskInfo[]
        visibleTasks: TaskInfo[]
        hiddenCount: number
        columnCount: number
        allCount: number
      }
    > = {}
    for (const col of KANBAN_COLUMNS) {
      const allColTasks = tasksByStatus[col.id] ?? []
      const recentOnly = col.id === 'DONE' && !showAllDone
      const colTasks = recentOnly
        ? allColTasks.filter((task) => isRecentlyDone(task, Date.now() - RECENT_DONE_MS))
        : allColTasks
      const pagination = recentOnly ? undefined : columnPagination?.[col.id]
      const visibleLimit = visibleByStatus[col.id] ?? KANBAN_COLUMN_PAGE_SIZE
      const visibleTasks = pagination ? colTasks : colTasks.slice(0, visibleLimit)
      const hiddenCount = pagination
        ? Math.max(0, pagination.total - colTasks.length)
        : Math.max(0, colTasks.length - visibleTasks.length)
      const columnCount = pagination?.total ?? colTasks.length
      const allCount = columnPagination?.[col.id]?.total ?? allColTasks.length
      map[col.id] = { colTasks, visibleTasks, hiddenCount, columnCount, allCount }
    }
    return map
  }, [tasksByStatus, columnPagination, visibleByStatus, showAllDone])

  const itemsByColumn = useMemo(() => {
    const map: Record<string, TaskInfo[]> = {}
    for (const col of KANBAN_COLUMNS) map[col.id] = columnMeta[col.id].visibleTasks
    return map
  }, [columnMeta])

  return (
    <KanbanBoard<TaskInfo, TaskStatus>
      columns={KANBAN_COLUMNS}
      itemsByColumn={itemsByColumn}
      getItemId={(task) => task.id}
      onDragEnd={handleDragEnd}
      isDragDisabled={(task) => readOnly || !canEditTask(task)}
      containerClassName="flex w-full flex-1 min-h-0 gap-2 overflow-x-auto overflow-y-hidden pb-4 items-start"
      columnClassName="h-full min-h-0 w-[264px] shrink-0 flex flex-col rounded-lg overflow-hidden"
      getColumnStyle={(col) =>
        ({ '--kanban-column-background': `${COL_ACCENT[col.id] ?? '#94a3b8'}08` }) as CSSProperties
      }
      droppableContentClassName="min-h-10 rounded-b-lg bg-[var(--kanban-column-background)] px-2 pb-2 space-y-2"
      getDroppableClassName={(isDraggingOver) =>
        `flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-b-lg transition-colors ${
          isDraggingOver ? 'bg-accent/5 ring-1 ring-inset ring-accent/30' : ''
        }`
      }
      renderColumnHeader={(col) => {
        const accent = COL_ACCENT[col.id] ?? '#94a3b8'
        const icon = COL_ICON[col.id]
        return (
          <div
            className="group/column flex shrink-0 items-center gap-2 rounded-t-lg px-2 py-2"
            style={{ backgroundColor: `${accent}0a` }}
          >
            <span
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium uppercase text-white"
              style={{ backgroundColor: accent }}
            >
              {icon}
              {col.label}
            </span>
            <span className="text-xs text-muted">{columnMeta[col.id].columnCount}</span>
            {!readOnly && (
              <button
                data-manage="tasks"
                type="button"
                aria-label="Add task"
                title="Add task"
                onClick={() => onAddTask?.(col.id)}
                className="ml-auto flex h-5 w-5 cursor-pointer items-center justify-center rounded text-muted opacity-0 hover:bg-black/5 group-hover/column:opacity-100 group-focus-within/column:opacity-100"
              >
                <Plus size={14} />
              </button>
            )}
          </div>
        )
      }}
      renderCard={(task) => (
        <InlineKanbanTaskCard
          task={task}
          projects={projectOptions(projectsQuery.data)}
          canEdit={canEditTask(task)}
          onOpen={() => onEdit(task)}
          onSave={handleCardSave}
          onTagsChanged={handleTagsChanged}
          onMore={onContextMenu ? (x, y) => handleContextMenu(x, y, task) : undefined}
        />
      )}
      getCardClassName={(_task, snapshot) =>
        `kanban-card group/card bg-white border border-border/70 rounded-[10px] p-2.5 cursor-pointer! transition-[border-color,box-shadow] hover:shadow-sm hover:border-ink/20 focus-within:border-ink/20 ${
          snapshot.isDragging
            ? 'shadow-xl ring-2 ring-accent/40 cursor-grabbing!'
            : 'shadow-[0_1px_3px_rgba(0,0,0,0.06)]'
        }`
      }
      onCardClick={(task, snapshot) => {
        if (!snapshot.isDragging) onEdit(task)
      }}
      onCardContextMenu={(task, e) => handleContextMenu(e.clientX, e.clientY, task)}
      renderAfterItems={(col) => {
        const { hiddenCount, allCount, columnCount } = columnMeta[col.id]
        const doneToggle =
          col.id === 'DONE' && (showAllDone || allCount > columnCount) ? (
            <button
              type="button"
              onClick={() => setShowAllDone((value) => !value)}
              className="w-full px-2 py-1 text-left text-xs text-muted hover:text-ink"
            >
              {showAllDone ? 'Show recent only' : `Show all done (${allCount})`}
            </button>
          ) : null
        if (hiddenCount <= 0)
          return (
            <>
              {doneToggle}
              {!readOnly && (
                <button
                  data-manage="tasks"
                  type="button"
                  onClick={() => onAddTask?.(col.id)}
                  className="flex h-8 w-full cursor-pointer items-center gap-1 px-2 text-xs text-muted hover:text-ink"
                >
                  <Plus size={14} /> Add Task
                </button>
              )}
            </>
          )
        const pagination = columnPagination?.[col.id]
        const visibleLimit = visibleByStatus[col.id] ?? KANBAN_COLUMN_PAGE_SIZE
        return (
          <>
            {doneToggle}
            <button
              type="button"
              onClick={() => {
                if (pagination && onLoadMoreStatus) {
                  onLoadMoreStatus(col.id)
                  return
                }
                setVisibleByStatus((prev) => ({
                  ...prev,
                  [col.id]: visibleLimit + KANBAN_COLUMN_PAGE_SIZE,
                }))
              }}
              disabled={loadingMoreStatus === col.id}
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-xs font-medium text-muted transition-colors hover:border-ink/20 hover:text-ink disabled:opacity-50"
            >
              {loadingMoreStatus === col.id
                ? 'Loading...'
                : `Show ${Math.min(KANBAN_COLUMN_PAGE_SIZE, hiddenCount)} more`}
            </button>
            {!readOnly && (
              <button
                data-manage="tasks"
                type="button"
                onClick={() => onAddTask?.(col.id)}
                className="flex h-8 w-full cursor-pointer items-center gap-1 px-2 text-xs text-muted hover:text-ink"
              >
                <Plus size={14} /> Add Task
              </button>
            )}
          </>
        )
      }}
    />
  )
}
