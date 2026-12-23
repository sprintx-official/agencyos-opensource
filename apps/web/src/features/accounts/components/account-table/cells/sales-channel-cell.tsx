import { useSalesChannels } from '@/features/accounts/filters/use-filter-meta'
import { SelectCell } from './select-cell'

interface SalesChannelCellProps {
  value: string | null
  onChange: (value: string | null) => Promise<void>
}

export function SalesChannelCell({ value, onChange }: SalesChannelCellProps) {
  const { data = [] } = useSalesChannels()

  const options = data.map((c) => ({ value: c.id, label: c.name }))

  return <SelectCell value={value} options={options} onChange={onChange} placeholder="—" />
}
