import { useCanManage } from '@/shared/lib/access'
import { useState, useEffect, useMemo, useCallback } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useLocation } from 'react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { useLedMemberIds } from '@/shared/hooks/use-led-member-ids'
import { useFilters } from '@/shared/components/filter'
import { taskFilterListSchema } from '@agencyos/validation'
import { isClient } from '@/shared/lib/feature-flags'
import { TaskCreateModal } from './task-create-modal'
import { TaskListView } from './task-list-view'
import { KanbanView } from './kanban-view'
import { TasksWorkspaceHeader } from './tasks-workspace-header'
import {
  applyMeModeFilter,
  buildKanbanFilters,
  buildKanbanParams,
  hasTeamAssigneeFilter as hasTeamAssigneeFilterCondition,
  type KanbanResponse,
} from './kanban-api'
import { TaskContextMenu } from './task-context-menu'
import { TaskFilterToolbar } from './task-filter-toolbar'
import { canDeleteTaskFor, isTaskRowEditableFor } from './task-permissions'
import { TASK_FIELDS, TASK_FIELDS_NO_PROJECT } from '../filters/field-config'
import { useTaskFilterLookups } from '../filters/use-lookups'
import { useTeamsQuery } from '@/features/teams/hooks/use-teams-query'
import { migrateLegacyTaskParams } from '../filters/legacy-migration'
import { dedupeTasksById, filterWorkspaceTasks } from '../tasks.utils'
import type { TaskStatus, TaskType } from '@agencyos/types'
import {
  useAccountsListQuery,
  useDeleteTask,
  useKanbanPageMutation,
  useKanbanQuery,
  useProjectsListQuery,
  useTasksListQuery,
} from '../hooks/use-task-queries'
import type { TaskInfo } from '../types'
import {
  getTaskSortOptions,
  normalizeTaskSortForView,
  TASK_DEFAULT_SORT,
  type TaskSort,
} from './task-table/sort-tasks'

interface TasksWorkspaceProps {
  projectId?: string
  accountId?: string
  assignedToId?: string
  embedded?: boolean
  lockedType?: TaskType
}

const EMPTY_KANBAN_COLUMNS: KanbanResponse['data'] = {}

export function TasksWorkspace({
  projectId,
  accountId,
  assignedToId,
  embedded,
  lockedType,
}: TasksWorkspaceProps) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const mayManageTasks = useCanManage('tasks')
  const readOnly = isClient(user?.role) || !mayManageTasks
  const ledMemberIds = useLedMemberIds()
  const canDeleteTask = (task: TaskInfo) => canDeleteTaskFor(task, user, readOnly, ledMemberIds)
  const isRowEditable = (task: TaskInfo) => isTaskRowEditableFor(task, user, readOnly)
  const anyEditable =
    !readOnly && (user?.role === 'OWNER' || isBdEquivalent(user?.role) || user?.role === 'BUILDER')
  const [view, setView] = useState<'list' | 'kanban'>(lockedType ? 'list' : 'kanban')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [meMode, setMeMode] = useState(false)
  const [showClosed, setShowClosed] = useState(false)
  const [sort, setSort] = useState<TaskSort>(TASK_DEFAULT_SORT)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const handler = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) setView('list')
    }
    handler(mq)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    setSort((current) => normalizeTaskSortForView(current, view))
  }, [view])
  // Kanban cannot filter by type, so a type-locked view stays on the list.
  useEffect(() => {
    if (lockedType) setView('list')
  }, [lockedType])
  const navigate = useNavigate()
  const location = useLocation()
  const [createStatus, setCreateStatus] = useState<TaskStatus | null>(null)
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; task: TaskInfo } | null>(null)
  const [loadingMoreStatus, setLoadingMoreStatus] = useState<string | null>(null)
  const handleContextMenu = (x: number, y: number, task: TaskInfo) => {
    setCtxMenu({ x, y, task })
  }
  const { state, addCondition, updateCondition, removeCondition, clearConditions } = useFilters({
    schema: taskFilterListSchema,
    migrateLegacyParams: migrateLegacyTaskParams,
  })
  const lookups = useTaskFilterLookups()

  const tasksQuery = useTasksListQuery({
    projectId,
    accountId,
    assignedToId,
    search: debouncedSearch,
    meUserId: meMode ? user?.id : null,
    sort,
    lockedType,
    enabled: view === 'list',
  })
  const { data: teams = [], isSuccess: teamsLoaded } = useTeamsQuery()
  const teamsById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams])
  const hasTeamFilter = useMemo(
    () => hasTeamAssigneeFilterCondition(state.conditions),
    [state.conditions],
  )
  const kanbanFilters = useMemo(
    () => buildKanbanFilters(state.conditions, projectId, teamsById, accountId),
    [accountId, projectId, state.conditions, teamsById],
  )
  const effectiveKanbanFilters = useMemo(() => {
    if (assignedToId) return { ...kanbanFilters, assignedToIds: [assignedToId] }
    return applyMeModeFilter(kanbanFilters, user?.id, meMode)
  }, [assignedToId, kanbanFilters, meMode, user?.id])
  const kanbanQueryString = useMemo(
    () => buildKanbanParams(effectiveKanbanFilters, debouncedSearch, sort).toString(),
    [debouncedSearch, effectiveKanbanFilters, sort],
  )
  const kanbanQuery = useKanbanQuery<KanbanResponse>(
    kanbanQueryString,
    view === 'kanban' && (!hasTeamFilter || teamsLoaded),
  )
  const { mutateAsync: fetchKanbanPageAsync } = useKanbanPageMutation<KanbanResponse>()
  const projectsQuery = useProjectsListQuery()
  const accountsQuery = useAccountsListQuery(!readOnly)
  const deleteMutation = useDeleteTask()

  const allTasks = useMemo(
    () => Array.from(new Map((tasksQuery.data?.data ?? []).map((t) => [t.id, t])).values()),
    [tasksQuery.data],
  )
  const projects = projectsQuery.data?.data ?? []
  const accounts = accountsQuery.data?.data ?? []
  const kanbanColumns = kanbanQuery.data?.data ?? EMPTY_KANBAN_COLUMNS
  const kanbanTasks = useMemo(
    () => dedupeTasksById(Object.values(kanbanColumns).flatMap((column) => column.tasks)),
    [kanbanColumns],
  )
  const kanbanPagination = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(kanbanColumns).map(([status, column]) => [
          status,
          { total: column.pagination.total, hasMore: column.pagination.hasMore },
        ]),
      ),
    [kanbanColumns],
  )

  const tasks = useMemo(
    () =>
      filterWorkspaceTasks(allTasks, {
        teamsById,
        conditions: state.conditions,
        inProject: !!projectId,
        hideClosed: !showClosed,
      }),
    [allTasks, teamsById, state.conditions, projectId, showClosed],
  )

  const loadMoreKanbanStatus = useCallback(
    async (status: string) => {
      const column = kanbanQuery.data?.data[status]
      if (!column || !column.pagination.hasMore || loadingMoreStatus) return
      setLoadingMoreStatus(status)
      try {
        const params = buildKanbanParams(effectiveKanbanFilters, debouncedSearch, sort, {
          columns: [status],
          offset: column.tasks.length,
        })
        const next = await fetchKanbanPageAsync(params.toString())
        const nextColumn = next.data[status]
        if (!nextColumn) return

        queryClient.setQueryData<KanbanResponse>(
          ['tasks', 'kanban', kanbanQueryString],
          (current) => {
            if (!current) return current
            const existing = current.data[status]?.tasks ?? []
            const merged = Array.from(
              new Map([...existing, ...nextColumn.tasks].map((task) => [task.id, task])).values(),
            )
            return {
              ...current,
              data: {
                ...current.data,
                [status]: { ...nextColumn, tasks: merged },
              },
            }
          },
        )
      } catch {
        toast.error('Failed to load more tasks')
      } finally {
        setLoadingMoreStatus(null)
      }
    },
    [
      debouncedSearch,
      effectiveKanbanFilters,
      kanbanQuery.data,
      fetchKanbanPageAsync,
      kanbanQueryString,
      loadingMoreStatus,
      queryClient,
      sort,
    ],
  )

  const activeTasksQuery = view === 'kanban' ? kanbanQuery : tasksQuery
  const activeTasks = view === 'kanban' ? kanbanTasks : tasks

  const handleEdit = (task: TaskInfo) => {
    navigate(`/tasks/${task.id}`, { state: { backgroundLocation: location } })
  }

  const baseFields = projectId ? TASK_FIELDS_NO_PROJECT : TASK_FIELDS
  const lockableFields = lockedType ? baseFields.filter((f) => f.field !== 'type') : baseFields
  const fields =
    readOnly || assignedToId
      ? lockableFields.filter((f) => f.field !== 'assignedToId')
      : lockableFields
  const sortOptions = useMemo(() => getTaskSortOptions(view), [view])
  const outerClass = embedded
    ? 'flex flex-col h-full gap-6 min-h-0 overflow-hidden'
    : 'flex flex-col h-full px-4 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8 gap-6 min-h-0 overflow-hidden'
  const scrollMargin = embedded ? '' : '-mx-4 px-4 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8'

  return (
    <div className={outerClass}>
      <TasksWorkspaceHeader
        embedded={embedded}
        readOnly={readOnly}
        search={search}
        view={view}
        showViewToggle={!lockedType}
        filters={
          <TaskFilterToolbar
            fields={fields}
            conditions={state.conditions}
            lookups={lookups}
            view={view}
            sort={sort}
            sortOptions={sortOptions}
            meMode={meMode}
            canUseMeMode={!!user?.id && !assignedToId}
            onToggleMeMode={() => setMeMode((value) => !value)}
            showClosed={view === 'list' ? showClosed : undefined}
            onToggleShowClosed={() => setShowClosed((value) => !value)}
            onSortChange={setSort}
            onAdd={addCondition}
            onUpdate={updateCondition}
            onRemove={removeCondition}
            onClear={clearConditions}
          />
        }
        onSearchChange={setSearch}
        onClearSearch={() => setSearch('')}
        onViewChange={setView}
        onCreateTask={() => setCreateStatus('TODO')}
      />

      {activeTasksQuery.isLoading && (
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
        </div>
      )}

      {activeTasksQuery.isError && (
        <div className="flex-1 flex flex-col items-center justify-center">
          <p className="text-red-500 mb-3">Failed to load tasks</p>
          <button
            onClick={() => activeTasksQuery.refetch()}
            className="bg-gray-100 text-ink hover:bg-gray-200 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {activeTasksQuery.isSuccess &&
        (view === 'list' ? (
          <div className={`flex-1 min-h-0 flex flex-col overflow-hidden ${scrollMargin}`}>
            <TaskListView
              tasks={activeTasks}
              projects={projects}
              accounts={accounts}
              onEdit={handleEdit}
              onDelete={(id) => deleteMutation.mutate(id)}
              canDelete={canDeleteTask}
              isRowEditable={isRowEditable}
              anyEditable={anyEditable}
              hideProjectColumn={!!projectId}
              readOnly={readOnly}
              sort={sort}
              onSortChange={setSort}
            />
          </div>
        ) : (
          <div className={`flex-1 min-h-0 flex flex-col overflow-hidden ${scrollMargin}`}>
            <KanbanView
              tasks={activeTasks}
              onEdit={handleEdit}
              onContextMenu={handleContextMenu}
              onAddTask={setCreateStatus}
              columnPagination={kanbanPagination}
              onLoadMoreStatus={loadMoreKanbanStatus}
              loadingMoreStatus={loadingMoreStatus}
              readOnly={readOnly}
              canEditTask={isRowEditable}
            />
          </div>
        ))}

      {createStatus && !readOnly && (
        <TaskCreateModal
          onClose={() => setCreateStatus(null)}
          lockedProjectId={projectId}
          initialStatus={createStatus}
        />
      )}

      {ctxMenu && (
        <TaskContextMenu
          task={ctxMenu.task}
          position={{ x: ctxMenu.x, y: ctxMenu.y }}
          onClose={() => setCtxMenu(null)}
          onOpen={handleEdit}
          onDelete={(id) => deleteMutation.mutate(id)}
          canDelete={canDeleteTask(ctxMenu.task)}
          readOnly={!isRowEditable(ctxMenu.task)}
        />
      )}
    </div>
  )
}
