import { EditableCell } from '../../editable-cell'

interface CountryCellProps {
  value: string | null
  onChange: (value: string | null) => Promise<void>
}

export function CountryCell({ value, onChange }: CountryCellProps) {
  return (
    <EditableCell
      value={value ?? ''}
      onSave={async (v) => onChange(v.trim() || null)}
      placeholder="—"
    />
  )
}
