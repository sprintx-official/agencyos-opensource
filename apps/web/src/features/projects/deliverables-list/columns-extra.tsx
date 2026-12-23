import type { ColumnDef } from '@tanstack/react-table'
import { Link } from 'react-router'
import type { DeliverableListRow } from '@agencyos/types'
import { EditableTextCell, EditableNumberCell, EditableDateCell, EditableMonthCell } from './cells'
import { SelectCell } from './select-cells'
import { BILLING_TYPE_OPTIONS } from './constants'
import type { DeliverableColumnMeta } from './column-meta'

type Save = (row: DeliverableListRow, data: Record<string, unknown>) => Promise<void> | void

function m(meta: DeliverableColumnMeta): DeliverableColumnMeta {
  return meta
}

// Columns hidden by default — surfaced via the header context menu.
export function buildExtraColumns(save: Save): ColumnDef<DeliverableListRow>[] {
  return [
    {
      id: 'account',
      header: 'Account',
      size: 170,
      meta: m({ label: 'Account', defaultVisible: false, defaultWidth: 170 }),
      cell: ({ row }) =>
        row.original.account ? (
          <Link
            to={`/accounts/${row.original.account.id}`}
            className="text-[12px] text-ink hover:underline truncate block"
          >
            {row.original.account.name}
          </Link>
        ) : (
          <span className="text-muted text-[12px]">—</span>
        ),
    },
    {
      id: 'description',
      header: 'Description',
      size: 240,
      meta: m({ label: 'Description', defaultVisible: false, defaultWidth: 240 }),
      cell: ({ row }) => (
        <EditableTextCell
          value={row.original.description}
          onSave={(v) => save(row.original, { description: v })}
        />
      ),
    },
    {
      id: 'billingType',
      header: 'Billing',
      size: 100,
      meta: m({ label: 'Billing', defaultVisible: false, defaultWidth: 100 }),
      cell: ({ row }) => (
        <SelectCell
          value={row.original.billingType}
          options={BILLING_TYPE_OPTIONS}
          onSave={(v) => save(row.original, { billingType: v })}
        />
      ),
    },
    {
      id: 'hourlyRate',
      header: 'Hourly Rate',
      size: 110,
      meta: m({ label: 'Hourly Rate', defaultVisible: false, defaultWidth: 110 }),
      cell: ({ row }) => (
        <EditableNumberCell
          value={row.original.hourlyRate}
          prefix="$"
          mask
          onSave={(v) => save(row.original, { hourlyRate: v })}
        />
      ),
    },
    {
      id: 'budgetHours',
      header: 'Budget Hours',
      size: 110,
      meta: m({ label: 'Budget Hours', defaultVisible: false, defaultWidth: 110 }),
      cell: ({ row }) => (
        <EditableNumberCell
          value={row.original.budgetHours}
          onSave={(v) => save(row.original, { budgetHours: v })}
        />
      ),
    },
    {
      id: 'tip',
      header: 'Tip',
      size: 90,
      meta: m({ label: 'Tip', defaultVisible: false, defaultWidth: 90 }),
      cell: ({ row }) => (
        <EditableNumberCell
          value={row.original.tip}
          prefix="$"
          mask
          onSave={(v) => save(row.original, { tip: v })}
        />
      ),
    },
    {
      id: 'startDate',
      header: 'Start Date',
      size: 120,
      meta: m({
        label: 'Start Date',
        defaultVisible: false,
        defaultWidth: 120,
        sortKey: 'startDate',
      }),
      cell: ({ row }) => (
        <EditableDateCell
          value={row.original.startDate}
          onSave={(v) => save(row.original, { startDate: v })}
        />
      ),
    },
    {
      id: 'endDate',
      header: 'End Date',
      size: 120,
      meta: m({ label: 'End Date', defaultVisible: false, defaultWidth: 120, sortKey: 'endDate' }),
      cell: ({ row }) => (
        <EditableDateCell
          value={row.original.endDate}
          onSave={(v) => save(row.original, { endDate: v })}
        />
      ),
    },
    {
      id: 'orderAcceptedOn',
      header: 'Order Accepted',
      size: 130,
      meta: m({
        label: 'Order Accepted',
        defaultVisible: false,
        defaultWidth: 130,
        sortKey: 'orderAcceptedOn',
      }),
      cell: ({ row }) => (
        <EditableDateCell
          value={row.original.orderAcceptedOn}
          onSave={(v) => save(row.original, { orderAcceptedOn: v })}
        />
      ),
    },
    {
      id: 'actualDeliveredOn',
      header: 'Delivered On',
      size: 130,
      meta: m({
        label: 'Delivered On',
        defaultVisible: false,
        defaultWidth: 130,
        sortKey: 'actualDeliveredOn',
      }),
      cell: ({ row }) => (
        <EditableDateCell
          value={row.original.actualDeliveredOn}
          onSave={(v) => save(row.original, { actualDeliveredOn: v })}
        />
      ),
    },
    {
      id: 'bookingMonth',
      header: 'Booking Month',
      size: 130,
      meta: m({ label: 'Booking Month', defaultVisible: false, defaultWidth: 130 }),
      cell: ({ row }) => (
        <EditableMonthCell
          value={row.original.bookingMonth}
          onSave={(v) => save(row.original, { bookingMonth: v })}
        />
      ),
    },
    {
      id: 'platformOrderId',
      header: 'Platform Order ID',
      size: 140,
      meta: m({ label: 'Platform Order ID', defaultVisible: false, defaultWidth: 140 }),
      cell: ({ row }) => (
        <EditableTextCell
          value={row.original.platformOrderId}
          onSave={(v) => save(row.original, { platformOrderId: v })}
        />
      ),
    },
    {
      id: 'salesChannel',
      header: 'Sales Channel',
      size: 140,
      meta: m({ label: 'Sales Channel', defaultVisible: false, defaultWidth: 140 }),
      cell: ({ row }) => (
        <span className="text-[12px] text-ink truncate block">
          {row.original.salesChannel?.name ?? <span className="text-muted">—</span>}
        </span>
      ),
    },
    {
      id: 'revisionCount',
      header: 'Revisions',
      size: 90,
      meta: m({ label: 'Revisions', defaultVisible: false, defaultWidth: 90 }),
      cell: ({ row }) => (
        <EditableNumberCell
          value={row.original.revisionCount}
          integer
          onSave={(v) => save(row.original, { revisionCount: v ?? 0 })}
        />
      ),
    },
    {
      id: 'order',
      header: 'Order',
      size: 80,
      meta: m({ label: 'Order', defaultVisible: false, defaultWidth: 80 }),
      cell: ({ row }) => (
        <EditableNumberCell
          value={row.original.order}
          integer
          onSave={(v) => save(row.original, { order: v ?? 0 })}
        />
      ),
    },
    {
      id: 'createdAt',
      header: 'Created',
      size: 110,
      meta: m({ label: 'Created', defaultVisible: false, defaultWidth: 110, sortKey: 'createdAt' }),
      cell: ({ row }) => (
        <EditableDateCell value={row.original.createdAt} onSave={async () => {}} readOnly />
      ),
    },
    {
      id: 'updatedAt',
      header: 'Updated',
      size: 110,
      meta: m({ label: 'Updated', defaultVisible: false, defaultWidth: 110 }),
      cell: ({ row }) => (
        <EditableDateCell value={row.original.updatedAt} onSave={async () => {}} readOnly />
      ),
    },
  ]
}
