import { useMemo } from 'react'
import { useLiveRef } from '@/features/accounts/hooks/use-live-ref'
import type { User } from '@agencyos/types'
import { DataTable } from '@/shared/components/list-kit'
import type { OpportunityInfo } from '../../types'
import { OpportunityContextMenu } from '../opportunity-context-menu'
import { buildOpportunityColumns } from './column-registry'
import {
  OPPORTUNITY_COLUMN_DEFAULT_ORDER,
  type AccountOption,
  type OpportunityFieldUpdate,
} from './column-types'

interface OpportunityTableProps {
  opportunities: OpportunityInfo[]
  isLoading: boolean
  onFieldUpdate: OpportunityFieldUpdate
  onStatusChange: (id: string, status: string) => void
  onDelete: (id: string) => void
  onOpenDetail: (opportunity: OpportunityInfo) => void
  bdUsers: User[]
  accounts: AccountOption[]
  sort: string
  order: 'asc' | 'desc'
  onSort: (col: string) => void
}

export function OpportunityTable({
  opportunities,
  isLoading,
  onFieldUpdate,
  onStatusChange,
  onDelete,
  onOpenDetail,
  bdUsers,
  accounts,
  sort,
  order,
  onSort,
}: OpportunityTableProps) {
  const liveRef = useLiveRef({ onFieldUpdate, onStatusChange, bdUsers, accounts })

  const columns = useMemo(
    () =>
      buildOpportunityColumns({
        onFieldUpdate: (id, data) => liveRef.current.onFieldUpdate(id, data),
        onStatusChange: (id, status) => liveRef.current.onStatusChange(id, status),
        getBdUsers: () => liveRef.current.bdUsers,
        getAccounts: () => liveRef.current.accounts,
      }),
    [],
  )

  return (
    <DataTable<OpportunityInfo>
      data={opportunities}
      columns={columns}
      getRowId={(opportunity) => opportunity.id}
      isLoading={isLoading}
      keyboardNavigation
      rowNumbers
      emptyMessage="No opportunities"
      emptySubMessage="Try adjusting your filters"
      columnPreferences={{
        viewKey: 'opportunities.list',
        defaultOrder: OPPORTUNITY_COLUMN_DEFAULT_ORDER,
      }}
      sort={{ by: sort, order, onSort }}
      onRowClick={onOpenDetail}
      onRowPeek={onOpenDetail}
      renderRowContextMenu={(opportunity, position, close) => (
        <OpportunityContextMenu
          opportunity={opportunity}
          position={position}
          onClose={close}
          onStatusChange={onStatusChange}
          onDelete={onDelete}
          onOpenDetail={onOpenDetail}
        />
      )}
    />
  )
}
