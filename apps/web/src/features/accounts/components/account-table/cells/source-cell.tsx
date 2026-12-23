import { SelectCell, type SelectOption } from './select-cell'
import { accountSourceBadge } from '@/shared/lib/constants'

const SOURCES = ['UPWORK', 'FIVERR', 'LINKEDIN', 'REFERRAL', 'DIRECT', 'WEBSITE', 'OTHER']

const options: SelectOption[] = SOURCES.map((s) => {
  const badge = accountSourceBadge[s]
  return {
    value: s,
    label: badge?.label ?? s,
    badgeBg: badge?.bg,
    badgeText: badge?.text,
  }
})

interface SourceCellProps {
  value: string | null
  onChange: (value: string | null) => Promise<void>
}

export function SourceCell({ value, onChange }: SourceCellProps) {
  return <SelectCell value={value} options={options} onChange={onChange} />
}
