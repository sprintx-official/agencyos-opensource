import { useEffect, useMemo, useRef, useState } from 'react'
import { DataTable } from '@/shared/components/list-kit'
import type { User } from '@agencyos/types'
import { useAssignableUsers } from '../../projects/deliverables-list/meta'
import type { AccountRef, BlockerInfo, ProjectOption } from '../types'
import { BlockerContextMenu } from './blocker-context-menu'
import {
  BLOCKER_COLUMN_DEFAULT_ORDER,
  BLOCKER_COLUMN_DEFAULT_ORDER_NO_PROJECT,
  buildBlockerColumns,
} from './blocker-table/column-registry'
import { BLOCKER_DEFAULT_SORT, sortBlockers } from './blocker-table/sort-blockers'
import { useUpdateBlocker } from './blocker-table/use-update-blocker'

interface BlockerListViewProps {
  blockers: BlockerInfo[]
  onEdit: (b: BlockerInfo) => void
  onDelete: (id: string) => void
  canDelete: (b: BlockerInfo) => boolean
  isRowEditable: (b: BlockerInfo) => boolean
  anyEditable: boolean
  filterKeys: [string, string, string]
  hideProjectColumn?: boolean
  projects: ProjectOption[]
  accounts: AccountRef[]
}

export function BlockerListView({
  blockers,
  onEdit,
  onDelete,
  canDelete,
  isRowEditable,
  anyEditable,
  filterKeys,
  hideProjectColumn,
  projects,
  accounts,
}: BlockerListViewProps) {
  const [sort, setSort] = useState<{ by: string; order: 'asc' | 'desc' }>(BLOCKER_DEFAULT_SORT)
  const { data: users = [] } = useAssignableUsers()
  const updateMutation = useUpdateBlocker()

  const liveRef = useRef<{
    onFieldUpdate: (id: string, data: Record<string, unknown>) => Promise<void>
    onEdit: (b: BlockerInfo) => void
    onDelete: (id: string) => void
    isRowEditable: (b: BlockerInfo) => boolean
    canDelete: (b: BlockerInfo) => boolean
    users: User[]
    projects: ProjectOption[]
    accounts: AccountRef[]
  }>({
    onFieldUpdate: async (id, data) => {
      await updateMutation.mutateAsync({ id, data })
    },
    onEdit,
    onDelete,
    isRowEditable,
    canDelete,
    users,
    projects,
    accounts,
  })
  useEffect(() => {
    liveRef.current = {
      onFieldUpdate: async (id, data) => {
        await updateMutation.mutateAsync({ id, data })
      },
      onEdit,
      onDelete,
      isRowEditable,
      canDelete,
      users,
      projects,
      accounts,
    }
  })

  const columns = useMemo(
    () =>
      buildBlockerColumns({
        anyEditable,
        omitProject: hideProjectColumn,
        isRowEditable: (b) => liveRef.current.isRowEditable(b),
        canDelete: (b) => liveRef.current.canDelete(b),
        onFieldUpdate: (id, data) => liveRef.current.onFieldUpdate(id, data),
        onEdit: (b) => liveRef.current.onEdit(b),
        onDelete: (id) => liveRef.current.onDelete(id),
        getUsers: () => liveRef.current.users,
        getProjects: () => liveRef.current.projects.map((p) => ({ value: p.id, label: p.name })),
        getAccounts: () => liveRef.current.accounts.map((a) => ({ value: a.id, label: a.name })),
      }),
    [anyEditable, hideProjectColumn],
  )

  const defaultOrder = hideProjectColumn
    ? BLOCKER_COLUMN_DEFAULT_ORDER_NO_PROJECT
    : BLOCKER_COLUMN_DEFAULT_ORDER
  const sorted = useMemo(() => sortBlockers(blockers, sort.by, sort.order), [blockers, sort])

  return (
    <DataTable<BlockerInfo>
      data={sorted}
      columns={columns}
      getRowId={(b) => b.id}
      emptyMessage="No blockers reported"
      emptySubMessage="Try adjusting your search or filters"
      columnPreferences={{
        viewKey: 'blockers.list',
        defaultOrder,
      }}
      sort={{
        by: sort.by,
        order: sort.order,
        onSort: (key) =>
          setSort((prev) =>
            prev.by === key
              ? { by: key, order: prev.order === 'asc' ? 'desc' : 'asc' }
              : { by: key, order: 'asc' },
          ),
      }}
      onRowClick={onEdit}
      renderRowContextMenu={(b, pos, close) => (
        <BlockerContextMenu
          blocker={b}
          position={pos}
          onClose={close}
          onOpen={onEdit}
          onDelete={onDelete}
          canDelete={canDelete(b)}
          filterKeys={filterKeys}
        />
      )}
    />
  )
}
