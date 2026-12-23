import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AccountTable } from '@/features/accounts/components/account-table'
import { QuickPeekDrawer } from '@/features/accounts/components/quick-peek-drawer'
import type { Account } from '@agencyos/types'
import { sortAccounts } from '../sort-accounts'
import { useAccountRowMutations, useBdUsers } from '@/shared/hooks/use-dashboard-shared'

export function AccountDrilldownBody({ rows, isLoading }: { rows: Account[]; isLoading: boolean }) {
  const queryClient = useQueryClient()
  const [peekId, setPeekId] = useState<string | null>(null)
  const [sort, setSortCol] = useState('createdAt')
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')

  const accounts = useMemo(() => sortAccounts(rows, sort, order), [rows, sort, order])

  const { data: bdUsers = [] } = useBdUsers()

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['fiverr-dashboard'] })
    queryClient.invalidateQueries({
      queryKey: ['accounts'],
      predicate: (q) => Array.isArray(q.queryKey) && q.queryKey[1] !== 'select-options',
    })
  }

  const { fieldUpdate: fieldUpdateMutation, remove: deleteMutation } =
    useAccountRowMutations(invalidate)

  function handleSort(col: string) {
    if (sort === col) setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))
    else {
      setSortCol(col)
      setOrder('asc')
    }
  }

  return (
    <>
      <AccountTable
        accounts={accounts}
        isLoading={isLoading}
        onFieldUpdate={(id, body) => fieldUpdateMutation.mutateAsync({ id, data: body })}
        bdUsers={bdUsers}
        onDelete={(id) => deleteMutation.mutate(id)}
        onPeek={setPeekId}
        selectedIds={new Set()}
        onToggleSelect={() => {}}
        onToggleAll={() => {}}
        sort={sort}
        order={order}
        onSort={handleSort}
        readOnly
      />
      {peekId && (
        <QuickPeekDrawer
          accountId={peekId}
          accounts={accounts}
          onClose={() => setPeekId(null)}
          onNavigate={setPeekId}
          bdUsers={bdUsers}
        />
      )}
    </>
  )
}
