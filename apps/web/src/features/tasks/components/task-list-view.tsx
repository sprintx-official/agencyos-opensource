import { useEffect, useMemo, useRef } from 'react'
import { DataTable } from '@/shared/components/list-kit'
import { useTaskAssignableUsersQuery } from '../hooks/use-task-queries'
import type { TaskInfo, User } from '@agencyos/types'
import type { ProjectInfo, AccountInfo } from '../types'
import { TaskContextMenu } from './task-context-menu'
import {
  TASK_COLUMN_DEFAULT_ORDER,
  TASK_COLUMN_DEFAULT_ORDER_NO_PROJECT,
  buildTaskColumns,
} from './task-table/column-registry'
import { sortTasks, type TaskSort } from './task-table/sort-tasks'
import { useUpdateTask } from './task-table/use-update-task'

interface TaskListViewProps {
  tasks: TaskInfo[]
  projects: ProjectInfo[]
  accounts: AccountInfo[]
  onEdit: (task: TaskInfo) => void
  onDelete: (id: string) => void
  canDelete: (task: TaskInfo) => boolean
  isRowEditable: (task: TaskInfo) => boolean
  anyEditable: boolean
  hideProjectColumn?: boolean
  readOnly?: boolean
  sort: TaskSort
  onSortChange: (sort: TaskSort) => void
}

export function TaskListView({
  tasks,
  projects,
  accounts,
  onEdit,
  onDelete,
  canDelete,
  isRowEditable,
  anyEditable,
  hideProjectColumn,
  readOnly,
  sort,
  onSortChange,
}: TaskListViewProps) {
  const usersQuery = useTaskAssignableUsersQuery()

  const updateMutation = useUpdateTask()

  const liveRef = useRef<{
    onEdit: (t: TaskInfo) => void
    onDelete: (id: string) => void
    onFieldUpdate: (id: string, data: Record<string, unknown>) => Promise<void>
    isRowEditable: (t: TaskInfo) => boolean
    canDelete: (t: TaskInfo) => boolean
    users: User[]
    projects: ProjectInfo[]
    accounts: AccountInfo[]
  }>({
    onEdit,
    onDelete,
    onFieldUpdate: async (id, data) => {
      await updateMutation.mutateAsync({ id, data })
    },
    isRowEditable,
    canDelete,
    users: usersQuery.data ?? [],
    projects,
    accounts,
  })
  useEffect(() => {
    liveRef.current = {
      onEdit,
      onDelete,
      onFieldUpdate: async (id, data) => {
        await updateMutation.mutateAsync({ id, data })
      },
      isRowEditable,
      canDelete,
      users: usersQuery.data ?? [],
      projects,
      accounts,
    }
  })

  const columns = useMemo(
    () =>
      buildTaskColumns({
        isRowEditable: (t) => liveRef.current.isRowEditable(t),
        canDelete: (t) => liveRef.current.canDelete(t),
        anyEditable,
        onFieldUpdate: (id, data) => liveRef.current.onFieldUpdate(id, data),
        onEdit: (t) => liveRef.current.onEdit(t),
        onDelete: (id) => liveRef.current.onDelete(id),
        getUsers: () => liveRef.current.users,
        getProjects: () => liveRef.current.projects.map((p) => ({ value: p.id, label: p.name })),
        getAccounts: () => liveRef.current.accounts.map((a) => ({ value: a.id, label: a.name })),
        omitProject: hideProjectColumn,
      }),
    [anyEditable, hideProjectColumn],
  )

  const defaultOrder = hideProjectColumn
    ? TASK_COLUMN_DEFAULT_ORDER_NO_PROJECT
    : TASK_COLUMN_DEFAULT_ORDER

  // Duration is a span, not a column Prisma can order by, so this key sorts the fetched page here.
  const orderedTasks = useMemo(
    () => (sort.by === 'duration' ? sortTasks(tasks, sort.by, sort.order) : tasks),
    [tasks, sort.by, sort.order],
  )

  return (
    <DataTable<TaskInfo>
      data={orderedTasks}
      columns={columns}
      getRowId={(t) => t.id}
      keyboardNavigation
      rowNumbers
      onRowPeek={onEdit}
      emptyMessage="No tasks found"
      emptySubMessage="Try adjusting your search or filters"
      columnPreferences={{
        viewKey: 'tasks.list',
        defaultOrder,
      }}
      sort={{
        by: sort.by,
        order: sort.order,
        onSort: (key) =>
          onSortChange(
            sort.by === key
              ? { by: key, order: sort.order === 'asc' ? 'desc' : 'asc' }
              : { by: key, order: 'asc' },
          ),
      }}
      onRowClick={onEdit}
      renderRowContextMenu={(t, pos, close) => (
        <TaskContextMenu
          task={t}
          position={pos}
          onClose={close}
          onOpen={onEdit}
          onDelete={onDelete}
          canDelete={canDelete(t)}
          readOnly={readOnly}
        />
      )}
    />
  )
}
