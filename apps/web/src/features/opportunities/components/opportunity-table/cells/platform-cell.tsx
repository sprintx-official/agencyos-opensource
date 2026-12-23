import { SelectCell } from '@/features/accounts/components/account-table/cells/select-cell'
import { PLATFORM_LABELS, PLATFORM_BADGE } from '@/shared/lib/constants'

const PLATFORM_OPTIONS = Object.entries(PLATFORM_LABELS).map(([value, label]) => {
  const badge = PLATFORM_BADGE[value]
  return {
    value,
    label,
    badgeBg: badge?.bg,
    badgeText: badge?.text,
  }
})

interface Props {
  value: string | null
  placeholder?: string
  fitContent?: boolean
  onChange: (value: string | null) => Promise<void>
}

export function PlatformCell({ value, placeholder = '—', fitContent = false, onChange }: Props) {
  return (
    <SelectCell
      value={value}
      options={PLATFORM_OPTIONS}
      placeholder={placeholder}
      onChange={onChange}
      truncate={!fitContent}
    />
  )
}
