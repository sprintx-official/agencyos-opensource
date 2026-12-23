import type { ColumnDef } from '@tanstack/react-table'
import { Link } from 'react-router'
import type { Account, LeadDirection } from '@agencyos/types'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import { useAuthStore } from '@/shared/lib/auth'
import { ReachLinksInline } from '../reach-links'
import { StatusCell } from './cells/status-cell'
import { DirectionCell } from './cells/direction-cell'
import { SourceCell } from './cells/source-cell'
import { OwnerCell } from './cells/owner-cell'
import { LastTouchCell } from './cells/last-touch-cell'
import { NextStepCell } from './cells/next-step-cell'
import { buildExtraColumns } from './columns-extra'
import type { AccountColumnMeta, ColumnContext } from './column-types'

export type { AccountFieldUpdate, ColumnContext } from './column-types'
export { ACCOUNT_COLUMN_DEFAULT_ORDER } from './column-types'

function avatarBlock(account: Account, onPeek: (id: string) => void) {
  const initials = getInitials(account.name)
  const colorClass = getAvatarColor(account.name)
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        onPeek(account.id)
      }}
      className="shrink-0 no-underline bg-transparent border-0 p-0 cursor-pointer"
      aria-label="Quick peek"
    >
      <div
        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${colorClass}`}
      >
        {initials}
      </div>
    </button>
  )
}

const dash = () => <span className="text-[11px] text-muted">—</span>

function NameCell({ account, onPeek }: { account: Account; onPeek: (id: string) => void }) {
  const isOwner = useAuthStore((s) => s.user?.role) === 'OWNER'
  return (
    <div className="flex items-center gap-2 min-w-0">
      {avatarBlock(account, onPeek)}
      <div className="min-w-0 flex items-center gap-1.5">
        <Link
          to={`/accounts/${account.id}`}
          className="block truncate text-sm text-ink hover:underline no-underline"
        >
          {account.name}
        </Link>
        {isOwner && account.excludedFromStats && (
          <span
            className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-warm text-muted"
            title="Excluded from sales stats"
          >
            Excluded
          </span>
        )}
      </div>
    </div>
  )
}

function buildCoreColumns(ctx: ColumnContext): ColumnDef<Account, unknown>[] {
  const { onFieldUpdate, onPeek, getBdUsers } = ctx
  return [
    {
      id: 'name',
      header: 'Name',
      accessorKey: 'name',
      size: 240,
      enableHiding: false,
      meta: {
        label: 'Name',
        defaultVisible: true,
        defaultWidth: 240,
        sortKey: 'name',
      } as AccountColumnMeta,
      cell: ({ row }) => <NameCell account={row.original} onPeek={onPeek} />,
    },
    {
      id: 'direction',
      header: 'Dir',
      size: 110,
      meta: { label: 'Direction', defaultVisible: false, defaultWidth: 110 } as AccountColumnMeta,
      cell: ({ row }) => (
        <DirectionCell
          value={row.original.direction}
          onChange={(v: LeadDirection | null) => onFieldUpdate(row.original.id, { direction: v })}
        />
      ),
    },
    {
      id: 'source',
      header: 'Source',
      size: 130,
      meta: { label: 'Source', defaultVisible: true, defaultWidth: 130 } as AccountColumnMeta,
      cell: ({ row }) => (
        <SourceCell
          value={row.original.source}
          onChange={(v) => onFieldUpdate(row.original.id, { source: v })}
        />
      ),
    },
    {
      id: 'reach',
      header: 'Reach',
      size: 160,
      meta: { label: 'Reach', defaultVisible: false, defaultWidth: 160 } as AccountColumnMeta,
      cell: ({ row }) => {
        const account = row.original
        const platformScoped = account.source === 'UPWORK' || account.source === 'FIVERR'
        if (
          platformScoped &&
          (!account.links || account.links.length === 0) &&
          (!account.primaryContactHandles || account.primaryContactHandles.length === 0)
        ) {
          return <span className="text-[11px] text-muted">— via platform</span>
        }
        if (!account.links?.length && !account.primaryContactHandles?.length) return dash()
        return <ReachLinksInline links={account.links} handles={account.primaryContactHandles} />
      },
    },
    {
      id: 'lastTouch',
      header: 'Last touch',
      size: 170,
      meta: {
        label: 'Last touch',
        defaultVisible: true,
        defaultWidth: 170,
        sortKey: 'lastContactDate',
      } as AccountColumnMeta,
      cell: ({ row }) => (
        <LastTouchCell
          bucket={row.original.stalenessBucket}
          lastContactDate={row.original.lastContactDate}
          lastTouchKind={row.original.lastTouchKind}
        />
      ),
    },
    {
      id: 'nextStep',
      header: 'Next step',
      size: 200,
      meta: {
        label: 'Next step',
        defaultVisible: true,
        defaultWidth: 200,
        sortKey: 'nextStepDueAt',
      } as AccountColumnMeta,
      cell: ({ row }) => <NextStepCell account={row.original} onFieldUpdate={onFieldUpdate} />,
    },
    {
      id: 'owner',
      header: 'Owner',
      size: 140,
      meta: { label: 'Owner', defaultVisible: true, defaultWidth: 140 } as AccountColumnMeta,
      cell: ({ row }) => (
        <OwnerCell
          account={row.original}
          getBdUsers={getBdUsers}
          onChange={(userId) => onFieldUpdate(row.original.id, { primaryOwnerId: userId })}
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
      } as AccountColumnMeta,
      cell: ({ row }) => (
        <StatusCell
          value={row.original.status}
          onSave={(v) => onFieldUpdate(row.original.id, { status: v })}
        />
      ),
    },
  ]
}

export function buildAccountColumns(ctx: ColumnContext): ColumnDef<Account, unknown>[] {
  return [...buildCoreColumns(ctx), ...buildExtraColumns(ctx)]
}
