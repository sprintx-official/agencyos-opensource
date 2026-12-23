import type { ColumnDef } from '@tanstack/react-table'
import type { Account, LostReason, Platform } from '@agencyos/types'
import { Mask, Money } from '@/shared/components/money'
import { TextCell } from './cells/text-cell'
import { NumberCell } from './cells/number-cell'
import { DateCell } from './cells/date-cell'
import { CountryCell } from './cells/country-cell'
import { PlatformsCell } from './cells/platforms-cell'
import { TagsCell } from './cells/tags-cell'
import { LostReasonCell } from './cells/lost-reason-cell'
import { SalesChannelCell } from './cells/sales-channel-cell'
import type { AccountColumnMeta, ColumnContext } from './column-types'

const dash = () => <span className="text-[11px] text-muted">—</span>

function RevenueCell({ value }: { value: number | null | undefined }) {
  if (value == null) return <Mask className="text-sm tabular-nums">{dash()}</Mask>
  return <Money amount={value} className="text-sm tabular-nums" />
}

export function buildExtraColumns(ctx: ColumnContext): ColumnDef<Account, unknown>[] {
  const { onFieldUpdate } = ctx
  return [
    {
      id: 'email',
      header: 'Email',
      size: 200,
      meta: { label: 'Email', defaultVisible: false, defaultWidth: 200 } as AccountColumnMeta,
      cell: ({ row }) => (
        <TextCell
          value={row.original.email ?? ''}
          type="email"
          onSave={(v) => onFieldUpdate(row.original.id, { email: v || null })}
        />
      ),
    },
    {
      id: 'phone',
      header: 'Phone',
      size: 150,
      meta: { label: 'Phone', defaultVisible: false, defaultWidth: 150 } as AccountColumnMeta,
      cell: ({ row }) => (
        <TextCell
          value={row.original.phone ?? ''}
          onSave={(v) => onFieldUpdate(row.original.id, { phone: v || null })}
        />
      ),
    },
    {
      id: 'country',
      header: 'Country',
      size: 130,
      meta: { label: 'Country', defaultVisible: true, defaultWidth: 130 } as AccountColumnMeta,
      cell: ({ row }) => (
        <CountryCell
          value={row.original.country}
          onChange={(v) => onFieldUpdate(row.original.id, { country: v })}
        />
      ),
    },
    {
      id: 'platforms',
      header: 'Platforms',
      size: 180,
      meta: {
        label: 'Platforms',
        defaultVisible: false,
        defaultWidth: 180,
      } as AccountColumnMeta,
      cell: ({ row }) => (
        <PlatformsCell
          value={row.original.platforms}
          onChange={(v: Platform[]) => onFieldUpdate(row.original.id, { platforms: v })}
        />
      ),
    },
    {
      id: 'salesChannel',
      header: 'Sales channel',
      size: 170,
      meta: {
        label: 'Sales channel',
        defaultVisible: false,
        defaultWidth: 170,
      } as AccountColumnMeta,
      cell: ({ row }) => (
        <SalesChannelCell
          value={row.original.salesChannelId}
          onChange={(id) => onFieldUpdate(row.original.id, { salesChannelId: id })}
        />
      ),
    },
    {
      id: 'estimatedValue',
      header: 'Est. value',
      size: 120,
      meta: {
        label: 'Estimated value',
        defaultVisible: false,
        defaultWidth: 120,
      } as AccountColumnMeta,
      cell: ({ row }) => (
        <NumberCell
          value={row.original.estimatedValue}
          prefix="$"
          onSave={(v) => onFieldUpdate(row.original.id, { estimatedValue: v })}
        />
      ),
    },
    {
      id: 'tags',
      header: 'Tags',
      size: 180,
      meta: { label: 'Tags', defaultVisible: false, defaultWidth: 180 } as AccountColumnMeta,
      cell: ({ row }) => <TagsCell accountId={row.original.id} tags={row.original.tags ?? []} />,
    },
    {
      id: 'lostReason',
      header: 'Lost reason',
      size: 150,
      meta: {
        label: 'Lost reason',
        defaultVisible: false,
        defaultWidth: 150,
      } as AccountColumnMeta,
      cell: ({ row }) => (
        <LostReasonCell
          value={row.original.lostReason}
          disabled={row.original.status !== 'LOST'}
          onChange={(v: LostReason | null) => onFieldUpdate(row.original.id, { lostReason: v })}
        />
      ),
    },
    {
      id: 'lostNote',
      header: 'Lost note',
      size: 200,
      meta: {
        label: 'Lost note',
        defaultVisible: false,
        defaultWidth: 200,
      } as AccountColumnMeta,
      cell: ({ row }) => (
        <TextCell
          value={row.original.lostNote ?? ''}
          disabled={row.original.status !== 'LOST'}
          disabledHint="Set status to Lost to edit"
          onSave={(v) => onFieldUpdate(row.original.id, { lostNote: v || null })}
        />
      ),
    },
    {
      id: 'totalRevenue',
      header: 'Revenue',
      size: 110,
      meta: {
        label: 'Total revenue',
        defaultVisible: true,
        defaultWidth: 110,
      } as AccountColumnMeta,
      cell: ({ row }) => <RevenueCell value={row.original.stats?.totalRevenue} />,
    },
    {
      id: 'activeProjects',
      header: 'Projects',
      size: 90,
      meta: {
        label: 'Active projects',
        defaultVisible: false,
        defaultWidth: 90,
      } as AccountColumnMeta,
      cell: ({ row }) => {
        const v = row.original.stats?.activeProjects
        if (v == null) return dash()
        return <span className="text-sm tabular-nums">{v}</span>
      },
    },
    {
      id: 'lastContactDate',
      header: 'Last contacted',
      size: 140,
      meta: {
        label: 'Last contacted (raw)',
        defaultVisible: false,
        defaultWidth: 140,
      } as AccountColumnMeta,
      cell: ({ row }) => (
        <DateCell
          value={row.original.lastContactDate}
          onChange={(v) => onFieldUpdate(row.original.id, { lastContactDate: v })}
        />
      ),
    },
    {
      id: 'contactedAt',
      header: 'First contacted',
      size: 140,
      meta: {
        label: 'First contacted',
        defaultVisible: true,
        defaultWidth: 140,
      } as AccountColumnMeta,
      cell: ({ row }) => (
        <DateCell
          value={row.original.contactedAt}
          onChange={(v) => onFieldUpdate(row.original.id, { contactedAt: v })}
        />
      ),
    },
    {
      id: 'createdAt',
      header: 'Created',
      size: 120,
      meta: {
        label: 'Created',
        defaultVisible: false,
        defaultWidth: 120,
        sortKey: 'createdAt',
      } as AccountColumnMeta,
      cell: ({ row }) =>
        row.original.createdAt ? (
          <span className="text-[11px] text-muted">
            {new Date(row.original.createdAt).toLocaleDateString()}
          </span>
        ) : (
          dash()
        ),
    },
    {
      id: 'updatedAt',
      header: 'Updated',
      size: 120,
      meta: {
        label: 'Updated',
        defaultVisible: false,
        defaultWidth: 120,
      } as AccountColumnMeta,
      cell: ({ row }) =>
        row.original.updatedAt ? (
          <span className="text-[11px] text-muted">
            {new Date(row.original.updatedAt).toLocaleDateString()}
          </span>
        ) : (
          dash()
        ),
    },
    {
      id: 'createdBy',
      header: 'Created by',
      size: 130,
      meta: {
        label: 'Created by',
        defaultVisible: false,
        defaultWidth: 130,
      } as AccountColumnMeta,
      cell: ({ row }) => {
        const u = row.original.createdBy
        if (!u) return dash()
        return (
          <span className="text-[11px] text-muted truncate">
            {u.firstName} {u.lastName}
          </span>
        )
      },
    },
  ]
}
