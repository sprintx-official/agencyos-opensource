import type { Account, User } from '@agencyos/types'
import { UserSelect } from '@/shared/components/user-select'

interface OwnerCellProps {
  account: Account
  getBdUsers: () => User[]
  onChange: (userId: string | null) => Promise<void>
}

export function OwnerCell({ account, getBdUsers, onChange }: OwnerCellProps) {
  return (
    <UserSelect value={account.primaryOwner ?? null} getUsers={getBdUsers} onChange={onChange} />
  )
}
