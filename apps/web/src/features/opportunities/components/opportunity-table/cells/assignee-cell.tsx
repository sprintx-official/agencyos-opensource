import type { User } from '@agencyos/types'
import { SelectCell } from '@/features/accounts/components/account-table/cells/select-cell'

interface Props {
  assignedToId: string | null
  getBdUsers: () => User[]
  onChange: (userId: string | null) => Promise<void>
}

export function AssigneeCell({ assignedToId, getBdUsers, onChange }: Props) {
  const options = getBdUsers().map((u) => ({
    value: u.id,
    label: `${u.firstName} ${u.lastName}`.trim() || u.email || u.id,
  }))

  return <SelectCell value={assignedToId} options={options} placeholder="—" onChange={onChange} />
}
