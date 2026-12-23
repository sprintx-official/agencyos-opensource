import { useEffect, useMemo, useRef, useState } from 'react'
import { DataTable } from '@/shared/components/list-kit'
import type { DeliverableInfo, DeliverableListRow, User } from '@agencyos/types'
import type { DeliverableWithRefs } from './deliverable-card'
import { DeliverableContextMenu } from './deliverable-context-menu'
import { useAssignableUsers } from '../deliverables-list/meta'
import {
  PROJECT_DELIVERABLE_COLUMN_DEFAULT_ORDER,
  buildProjectDeliverableColumns,
} from './project-deliverable-table/column-registry'
import {
  PROJECT_DELIVERABLE_DEFAULT_SORT,
  sortDeliverables,
} from './project-deliverable-table/sort-deliverables'
import { useUpdateProjectDeliverable } from './project-deliverable-table/use-update-project-deliverable'

interface ProjectDeliverableListViewProps {
  deliverables: DeliverableWithRefs[]
  projectId: string
  projectName: string
  projectAccount?: { id: string; name: string }
  editable: boolean
  onEdit: (d: DeliverableInfo) => void
  onViewDetail: (id: string) => void
  onDelete: (id: string) => void
  canDelete: (d: DeliverableInfo) => boolean
}

export function ProjectDeliverableListView({
  deliverables,
  projectId,
  projectName,
  projectAccount,
  editable,
  onEdit,
  onViewDetail,
  onDelete,
  canDelete,
}: ProjectDeliverableListViewProps) {
  const [sort, setSort] = useState<{ by: string; order: 'asc' | 'desc' }>(
    PROJECT_DELIVERABLE_DEFAULT_SORT,
  )

  const { data: users = [] } = useAssignableUsers()
  const updateMutation = useUpdateProjectDeliverable(projectId)

  // Stable columns array: rebuilding it would unmount cells and close open dropdowns mid-edit.
  const liveRef = useRef<{
    onFieldUpdate: (id: string, data: Record<string, unknown>) => Promise<void>
    onEdit: (d: DeliverableInfo) => void
    onDelete: (id: string) => void
    users: User[]
  }>({
    onFieldUpdate: async (id, data) => {
      await updateMutation.mutateAsync({ id, data })
    },
    onEdit,
    onDelete,
    users,
  })
  useEffect(() => {
    liveRef.current = {
      onFieldUpdate: async (id, data) => {
        await updateMutation.mutateAsync({ id, data })
      },
      onEdit,
      onDelete,
      users,
    }
  })

  const columns = useMemo(
    () =>
      buildProjectDeliverableColumns({
        editable,
        onFieldUpdate: (id, data) => liveRef.current.onFieldUpdate(id, data),
        onEdit: (d) => liveRef.current.onEdit(d),
        onDelete: (id) => liveRef.current.onDelete(id),
        getUsers: () => liveRef.current.users,
      }),
    [editable],
  )

  const enriched = useMemo<DeliverableListRow[]>(
    () =>
      deliverables.map((d) => ({
        ...d,
        trackedTaskHours: d.trackedTaskHours ?? 0,
        project: { id: projectId, name: projectName },
        account: projectAccount ?? null,
        assignedTo: d.assignedTo
          ? {
              id: d.assignedTo.id,
              firstName: d.assignedTo.firstName,
              lastName: d.assignedTo.lastName,
              avatarUrl: d.assignedTo.avatarUrl ?? null,
            }
          : null,
        salesChannel: d.salesChannel ? { id: d.salesChannel.id, name: d.salesChannel.name } : null,
      })),
    [deliverables, projectId, projectName, projectAccount],
  )

  const sorted = useMemo(() => sortDeliverables(enriched, sort.by, sort.order), [enriched, sort])

  return (
    <DataTable<DeliverableListRow>
      data={sorted}
      columns={columns}
      getRowId={(d) => d.id}
      emptyMessage="No deliverables yet"
      emptySubMessage="Add a deliverable to get started"
      columnPreferences={{
        viewKey: 'projects.deliverables',
        defaultOrder: PROJECT_DELIVERABLE_COLUMN_DEFAULT_ORDER,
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
      onRowClick={(d) => onViewDetail(d.id)}
      renderRowContextMenu={(d, pos, close) => (
        <DeliverableContextMenu
          deliverable={d}
          projectId={projectId}
          position={pos}
          onClose={close}
          onOpen={onEdit}
          onDelete={onDelete}
          canDelete={canDelete(d)}
        />
      )}
    />
  )
}
