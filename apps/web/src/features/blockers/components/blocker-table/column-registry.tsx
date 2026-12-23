import { ProjectSelect } from '@/shared/components/project-select'
import type { ColumnDef } from '@tanstack/react-table'
import type { BlockerInfo, User } from '@agencyos/types'
import type { DataTableColumnMeta } from '@/shared/components/list-kit'
import { UserAvatar } from '@/shared/components/user-avatar'
import { EditableTextCell, EditableDateCell } from '../../../projects/deliverables-list/cells'
import {
  SelectCell,
  UserSelectCell,
  type SelectOption,
} from '../../../projects/deliverables-list/select-cells'
import { BLOCKER_STATUS_BADGE } from '../../blockers.utils'
import {
  AccountDisplayCell,
  ActionsCell,
  AssigneeDisplayCell,
  CausedByDisplayCell,
  CreatedAtDisplayCell,
  DueDateDisplayCell,
  EditWrap,
  ProjectDisplayCell,
  StatusDisplayCell,
  TitleDisplayCell,
} from './cells'

function meta(m: DataTableColumnMeta): DataTableColumnMeta {
  return m
}

const STATUS_OPTIONS = [
  {
    value: 'PENDING',
    label: BLOCKER_STATUS_BADGE.PENDING.label,
    badgeBg: BLOCKER_STATUS_BADGE.PENDING.bg,
    badgeText: BLOCKER_STATUS_BADGE.PENDING.text,
  },
  {
    value: 'IN_PROGRESS',
    label: BLOCKER_STATUS_BADGE.IN_PROGRESS.label,
    badgeBg: BLOCKER_STATUS_BADGE.IN_PROGRESS.bg,
    badgeText: BLOCKER_STATUS_BADGE.IN_PROGRESS.text,
  },
  {
    value: 'RESOLVED',
    label: BLOCKER_STATUS_BADGE.RESOLVED.label,
    badgeBg: BLOCKER_STATUS_BADGE.RESOLVED.bg,
    badgeText: BLOCKER_STATUS_BADGE.RESOLVED.text,
  },
]

interface BuildBlockerColumnsCtx {
  isRowEditable: (b: BlockerInfo) => boolean
  canDelete: (b: BlockerInfo) => boolean
  anyEditable: boolean
  onFieldUpdate: (id: string, data: Record<string, unknown>) => Promise<void>
  onEdit: (b: BlockerInfo) => void
  onDelete: (id: string) => void
  getUsers: () => User[]
  getProjects: () => SelectOption[]
  getAccounts: () => SelectOption[]
  omitProject?: boolean
}

function wrap(
  isEditable: boolean,
  editableRender: React.ReactNode,
  readonlyRender: React.ReactNode,
) {
  return isEditable ? (
    <EditWrap>{editableRender}</EditWrap>
  ) : (
    <div className="pointer-events-none w-full">{readonlyRender}</div>
  )
}

export function buildBlockerColumns(
  ctx: BuildBlockerColumnsCtx,
): ColumnDef<BlockerInfo, unknown>[] {
  const save = (id: string, data: Record<string, unknown>) => ctx.onFieldUpdate(id, data)

  const allColumns: ColumnDef<BlockerInfo, unknown>[] = [
    {
      id: 'title',
      header: 'Title',
      cell: ({ row }) => {
        const b = row.original
        return wrap(
          ctx.isRowEditable(b),
          <EditableTextCell value={b.title} onSave={(v) => save(b.id, { title: v ?? '' })} />,
          <TitleDisplayCell blocker={b} />,
        )
      },
      meta: meta({ label: 'Title', defaultVisible: true, defaultWidth: 280, sortKey: 'title' }),
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const b = row.original
        return wrap(
          ctx.isRowEditable(b),
          <SelectCell
            value={b.status}
            options={STATUS_OPTIONS}
            onSave={(v) => save(b.id, { status: v })}
          />,
          <StatusDisplayCell blocker={b} />,
        )
      },
      meta: meta({ label: 'Status', defaultVisible: true, defaultWidth: 120, sortKey: 'status' }),
    },
    {
      id: 'blockerFrom',
      header: 'Caused by',
      cell: ({ row }) => {
        const b = row.original
        return wrap(
          ctx.isRowEditable(b),
          <EditableTextCell
            value={b.blockerFrom ?? ''}
            onSave={(v) => save(b.id, { blockerFrom: v === '' ? null : v })}
          />,
          <CausedByDisplayCell blocker={b} />,
        )
      },
      meta: meta({
        label: 'Caused by',
        defaultVisible: true,
        defaultWidth: 140,
        sortKey: 'blockerFrom',
      }),
    },
    {
      id: 'project',
      header: 'Project',
      cell: ({ row }) => {
        const b = row.original
        return wrap(
          ctx.isRowEditable(b),
          <ProjectSelect
            projects={ctx.getProjects().map((p) => ({ id: p.value, name: p.label }))}
            value={b.projectId ?? ''}
            currentProject={b.project}
            variant="cell"
            placeholder="—"
            onChange={(v) => {
              void save(b.id, { projectId: v || null }).catch(() => undefined)
            }}
          />,
          <ProjectDisplayCell blocker={b} />,
        )
      },
      meta: meta({ label: 'Project', defaultVisible: true, defaultWidth: 160, sortKey: 'project' }),
    },
    {
      id: 'dueDate',
      header: 'Due date',
      cell: ({ row }) => {
        const b = row.original
        return wrap(
          ctx.isRowEditable(b),
          <EditableDateCell value={b.dueDate} onSave={(v) => save(b.id, { dueDate: v })} />,
          <DueDateDisplayCell blocker={b} />,
        )
      },
      meta: meta({
        label: 'Due date',
        defaultVisible: true,
        defaultWidth: 150,
        sortKey: 'dueDate',
      }),
    },
    {
      id: 'assignee',
      header: 'Assignee',
      cell: ({ row }) => {
        const b = row.original
        const a = b.assignedTo
        return wrap(
          ctx.isRowEditable(b),
          <div className="flex items-center gap-2 min-w-0">
            {a && (
              <UserAvatar
                name={`${a.firstName} ${a.lastName}`.trim()}
                src={a.avatarUrl}
                userId={a.id}
                size="sm"
              />
            )}
            <div className="flex-1 min-w-0">
              <UserSelectCell
                value={a ? { id: a.id, firstName: a.firstName, lastName: a.lastName } : null}
                getUsers={ctx.getUsers}
                onSave={(v) => save(b.id, { assignedToId: v })}
              />
            </div>
          </div>,
          <AssigneeDisplayCell blocker={b} />,
        )
      },
      meta: meta({
        label: 'Assignee',
        defaultVisible: true,
        defaultWidth: 180,
        sortKey: 'assignee',
      }),
    },
    {
      id: 'account',
      header: 'Account',
      cell: ({ row }) => {
        const b = row.original
        return wrap(
          ctx.isRowEditable(b),
          <SelectCell
            value={b.accountId ?? null}
            options={ctx.getAccounts()}
            allowClear
            placeholder="—"
            onSave={(v) => save(b.id, { accountId: v })}
          />,
          <AccountDisplayCell blocker={b} />,
        )
      },
      meta: meta({
        label: 'Account',
        defaultVisible: false,
        defaultWidth: 140,
        sortKey: 'account',
      }),
    },
    {
      id: 'createdAt',
      header: 'Created',
      cell: ({ row }) => {
        const display = <CreatedAtDisplayCell blocker={row.original} />
        return wrap(false, display, display)
      },
      meta: meta({
        label: 'Created',
        defaultVisible: false,
        defaultWidth: 140,
        sortKey: 'createdAt',
      }),
    },
  ]

  const filtered = ctx.omitProject ? allColumns.filter((c) => c.id !== 'project') : allColumns

  const columns: ColumnDef<BlockerInfo, unknown>[] = [...filtered]

  if (ctx.anyEditable) {
    columns.push({
      id: 'actions',
      header: () => <span className="normal-case">Actions</span>,
      cell: ({ row }) => (
        <ActionsCell
          blocker={row.original}
          isEditable={ctx.isRowEditable(row.original)}
          canDelete={ctx.canDelete(row.original)}
          onEdit={ctx.onEdit}
          onDelete={ctx.onDelete}
        />
      ),
      enableResizing: false,
      meta: meta({ label: 'Actions', defaultVisible: true, defaultWidth: 90 }),
    })
  }

  return columns
}

export const BLOCKER_COLUMN_DEFAULT_ORDER: string[] = [
  'title',
  'status',
  'blockerFrom',
  'project',
  'dueDate',
  'assignee',
  'account',
  'createdAt',
  'actions',
]

export const BLOCKER_COLUMN_DEFAULT_ORDER_NO_PROJECT: string[] =
  BLOCKER_COLUMN_DEFAULT_ORDER.filter((id) => id !== 'project')
