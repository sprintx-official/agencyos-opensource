import { SelectCell } from './select-cell'
import type { LeadDirection } from '@agencyos/types'

interface DirectionCellProps {
  value: LeadDirection | null
  onChange: (value: LeadDirection | null) => Promise<void>
}

export function DirectionCell({ value, onChange }: DirectionCellProps) {
  return (
    <SelectCell
      value={value}
      options={[
        { value: 'INBOUND', label: '↙ Inbound' },
        { value: 'OUTBOUND', label: '↗ Outbound' },
      ]}
      onChange={(v) => onChange(v as LeadDirection | null)}
      renderTrigger={(sel) => {
        if (!sel) return <span className="text-[11px] text-muted">—</span>
        const cls = sel.value === 'INBOUND' ? 'text-green-700' : 'text-blue-700'
        return <span className={`text-[11px] ${cls}`}>{sel.label}</span>
      }}
    />
  )
}
