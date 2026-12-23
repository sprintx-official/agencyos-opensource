import { EditableCell } from '../editable-cell'
import { useHideFinance, FINANCE_MASK } from '@/shared/components/money'

interface Props {
  value: string | null
  onSave: (value: string) => Promise<void>
}

export function OpportunityBudgetCell({ value, onSave }: Props) {
  const hideFinance = useHideFinance()

  if (hideFinance) {
    return (
      <span
        className="block w-full truncate text-sm text-muted/60 px-1 -mx-1 py-0.5 cursor-not-allowed"
        title="Finance is hidden"
      >
        {value ? FINANCE_MASK : '—'}
      </span>
    )
  }

  return (
    <EditableCell value={value ?? ''} type="number" prefix="$" placeholder="—" onSave={onSave} />
  )
}
