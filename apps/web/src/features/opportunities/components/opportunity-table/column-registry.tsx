import type { ColumnDef } from '@tanstack/react-table'
import { Link } from 'react-router'
import { EditableCell } from '@/features/accounts/components/editable-cell'
import { OPPORTUNITY_TYPE_LABELS, opportunityTypeBadge } from '@/shared/lib/constants'
import { timeAgo } from '@/shared/lib/utils'
import type { OpportunityInfo } from '../../types'
import { StatusCell } from './cells/status-cell'
import { PlatformCell } from './cells/platform-cell'
import { AssigneeCell } from './cells/assignee-cell'
import { AccountPickerCell } from './cells/account-picker-cell'
import { BudgetCell } from './cells/budget-cell'
import type { ColumnContext, OpportunityColumnMeta } from './column-types'

const dash = () => <span className="text-[11px] text-muted">—</span>

function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function buildOpportunityColumns(ctx: ColumnContext): ColumnDef<OpportunityInfo, unknown>[] {
  const { onFieldUpdate, onStatusChange, getBdUsers, getAccounts } = ctx

  return [
    {
      id: 'title',
      header: 'Title',
      size: 380,
      enableHiding: false,
      meta: {
        label: 'Title',
        defaultVisible: true,
        defaultWidth: 380,
        sortKey: 'title',
      } as OpportunityColumnMeta,
      cell: ({ row }) => (
        <EditableCell
          value={row.original.title}
          required
          onSave={(v) => onFieldUpdate(row.original.id, { title: v })}
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      size: 120,
      meta: {
        label: 'Status',
        defaultVisible: true,
        defaultWidth: 120,
        sortKey: 'status',
      } as OpportunityColumnMeta,
      cell: ({ row }) => (
        <StatusCell
          status={row.original.status}
          type={row.original.type}
          onChange={(s) => onStatusChange(row.original.id, s)}
        />
      ),
    },
    {
      id: 'type',
      header: 'Type',
      size: 100,
      meta: {
        label: 'Type',
        defaultVisible: true,
        defaultWidth: 100,
        sortKey: 'type',
      } as OpportunityColumnMeta,
      cell: ({ row }) => {
        const t = row.original.type
        const badge = opportunityTypeBadge[t]
        return (
          <span
            className={`text-[11px] px-2 py-0.5 rounded font-medium ${badge?.bg ?? 'bg-gray-100'} ${badge?.text ?? 'text-gray-600'}`}
          >
            {OPPORTUNITY_TYPE_LABELS[t] ?? t}
          </span>
        )
      },
    },
    {
      id: 'platform',
      header: 'Platform',
      size: 110,
      meta: {
        label: 'Platform',
        defaultVisible: true,
        defaultWidth: 110,
        sortKey: 'platform',
      } as OpportunityColumnMeta,
      cell: ({ row }) => (
        <PlatformCell
          value={row.original.platform}
          onChange={(v) => onFieldUpdate(row.original.id, { platform: v })}
        />
      ),
    },
    {
      id: 'budget',
      header: 'Budget',
      size: 110,
      meta: {
        label: 'Budget',
        defaultVisible: true,
        defaultWidth: 110,
        sortKey: 'budget',
      } as OpportunityColumnMeta,
      cell: ({ row }) => (
        <BudgetCell
          budget={row.original.budget}
          budgetType={row.original.budgetType}
          onSave={(next) => onFieldUpdate(row.original.id, next)}
        />
      ),
    },
    {
      id: 'assignee',
      header: 'Assignee',
      size: 90,
      meta: {
        label: 'Assignee',
        defaultVisible: true,
        defaultWidth: 90,
      } as OpportunityColumnMeta,
      cell: ({ row }) => (
        <AssigneeCell
          assignedToId={row.original.assignedToId}
          getBdUsers={getBdUsers}
          onChange={(userId) => onFieldUpdate(row.original.id, { assignedToId: userId })}
        />
      ),
    },
    {
      id: 'account',
      header: 'Account',
      size: 100,
      meta: {
        label: 'Account',
        defaultVisible: true,
        defaultWidth: 100,
      } as OpportunityColumnMeta,
      cell: ({ row }) => (
        <AccountPickerCell
          value={row.original.account}
          getAccounts={getAccounts}
          onChange={(accountId) => onFieldUpdate(row.original.id, { accountId })}
        />
      ),
    },
    {
      id: 'subcategory',
      header: 'Subcategory',
      size: 160,
      meta: {
        label: 'Subcategory',
        defaultVisible: false,
        defaultWidth: 160,
        sortKey: 'subcategory',
      } as OpportunityColumnMeta,
      cell: ({ row }) => (
        <EditableCell
          value={row.original.subcategory ?? ''}
          placeholder="— Add"
          onSave={(v) => onFieldUpdate(row.original.id, { subcategory: v || null })}
        />
      ),
    },
    {
      id: 'postedAt',
      header: 'Posted',
      size: 130,
      meta: {
        label: 'Posted',
        defaultVisible: true,
        defaultWidth: 130,
        sortKey: 'postedAt',
      } as OpportunityColumnMeta,
      cell: ({ row }) => {
        const v = row.original.postedAt
        if (!v) return dash()
        return (
          <span className="text-sm text-ink">
            {formatDate(v)} <span className="text-muted text-xs font-normal">({timeAgo(v)})</span>
          </span>
        )
      },
    },
    {
      id: 'createdAt',
      header: 'Created',
      size: 110,
      meta: {
        label: 'Created',
        defaultVisible: true,
        defaultWidth: 110,
        sortKey: 'createdAt',
      } as OpportunityColumnMeta,
      cell: ({ row }) => (
        <span className="text-sm text-ink">{formatDate(row.original.createdAt)}</span>
      ),
    },
    {
      id: 'source',
      header: 'Source',
      size: 100,
      meta: {
        label: 'Source',
        defaultVisible: false,
        defaultWidth: 100,
      } as OpportunityColumnMeta,
      cell: ({ row }) => {
        const url = row.original.sourceUrl
        if (!url) return dash()
        return (
          <Link
            to={url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-sm text-accent hover:underline"
          >
            Open ↗
          </Link>
        )
      },
    },
  ]
}
