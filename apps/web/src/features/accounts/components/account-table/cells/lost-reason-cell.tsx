import { SelectCell, type SelectOption } from './select-cell'
import type { LostReason } from '@agencyos/types'

const options: SelectOption[] = [
  { value: 'NO_REPLY', label: 'No reply' },
  { value: 'LOW_BUDGET', label: 'Low budget' },
  { value: 'OUT_OF_SCOPE', label: 'Out of scope' },
  { value: 'WENT_ELSEWHERE', label: 'Went elsewhere' },
  { value: 'SCAM', label: 'Scam' },
  { value: 'OTHER', label: 'Other' },
]

interface LostReasonCellProps {
  value: LostReason | null
  disabled?: boolean
  onChange: (value: LostReason | null) => Promise<void>
}

export function LostReasonCell({ value, disabled, onChange }: LostReasonCellProps) {
  return (
    <SelectCell
      value={value}
      options={options}
      onChange={(v) => onChange(v as LostReason | null)}
      disabled={disabled}
      disabledHint="Set status to Lost to edit"
    />
  )
}
