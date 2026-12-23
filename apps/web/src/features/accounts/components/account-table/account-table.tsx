import { useMemo } from 'react'
import { useLiveRef } from '../../hooks/use-live-ref'
import type { Account, User } from '@agencyos/types'
import { Spinner } from '@/shared/components/spinner'
import { DataTable } from '@/shared/components/list-kit'
import { AccountContextMenu } from '../account-context-menu'
import { QuickAddRow } from '../quick-add-row'
import {
  ACCOUNT_COLUMN_DEFAULT_ORDER,
  buildAccountColumns,
  type AccountFieldUpdate,
} from './column-registry'

interface AccountTableProps {
  accounts: Account[]
  isLoading: boolean
  onFieldUpdate: AccountFieldUpdate
  quickAddRef?: React.RefObject<HTMLInputElement | null>
  bdUsers: User[]
  onDelete: (id: string) => void
  onPeek: (id: string) => void
  selectedIds: Set<string>
  onToggleSelect: (id: string) => void
  onToggleAll: () => void
  sort: string
  order: 'asc' | 'desc'
  onSort: (col: string) => void
  readOnly?: boolean
}

export function AccountTable({
  accounts,
  isLoading,
  onFieldUpdate,
  quickAddRef,
  bdUsers,
  onDelete,
  onPeek,
  selectedIds,
  onToggleSelect,
  onToggleAll,
  sort,
  order,
  onSort,
  readOnly = false,
}: AccountTableProps) {
  const liveRef = useLiveRef({ onFieldUpdate, onPeek, bdUsers })

  const columns = useMemo(
    () =>
      buildAccountColumns({
        onFieldUpdate: (id, data) => liveRef.current.onFieldUpdate(id, data),
        onPeek: (id) => liveRef.current.onPeek(id),
        getBdUsers: () => liveRef.current.bdUsers,
      }),
    [],
  )

  return (
    <DataTable<Account>
      data={accounts}
      columns={columns}
      getRowId={(account) => account.id}
      isLoading={isLoading}
      keyboardNavigation
      rowNumbers
      emptyMessage="No accounts found"
      emptySubMessage="Try adjusting your search or filters"
      columnPreferences={{ viewKey: 'accounts.list', defaultOrder: ACCOUNT_COLUMN_DEFAULT_ORDER }}
      sort={{ by: sort, order, onSort }}
      selection={readOnly ? undefined : { ids: selectedIds, onToggle: onToggleSelect, onToggleAll }}
      headerAccessory={readOnly ? undefined : <QuickAddRow inputRef={quickAddRef} />}
      onRowPeek={(account) => onPeek(account.id)}
      renderRowContextMenu={(account, position, close) => (
        <AccountContextMenu
          account={account}
          position={position}
          bdUsers={bdUsers}
          onClose={close}
          onStatusChange={(id, status) => onFieldUpdate(id, { status })}
          onAssign={(id, userId) => onFieldUpdate(id, { primaryOwnerId: userId })}
          onDelete={onDelete}
          onPeek={onPeek}
        />
      )}
    />
  )
}

export function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center p-8">
      <Spinner className="h-6 w-6 text-muted" />
    </div>
  )
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-muted">
      <p className="text-lg font-medium">{message}</p>
      <p className="text-sm mt-1">Try adjusting your search or filters</p>
    </div>
  )
}
