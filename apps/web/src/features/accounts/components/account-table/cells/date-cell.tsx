import { DateCellPicker } from '@/shared/components/date-time-picker/date-cell-picker'

interface DateCellProps {
  value: string | null
  onChange: (value: string | null) => Promise<void>
}

function toInputValue(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function DateCell({ value, onChange }: DateCellProps) {
  return (
    <DateCellPicker
      value={toInputValue(value) || null}
      onSave={(next) => {
        if (!next) return onChange(null)
        const [year, month, day] = next.slice(0, 10).split('-').map(Number)
        return onChange(new Date(year, month - 1, day).toISOString())
      }}
    />
  )
}
