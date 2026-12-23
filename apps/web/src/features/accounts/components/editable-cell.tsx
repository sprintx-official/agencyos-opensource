import { InlineTextCell } from '@/shared/components/list-kit/inline-text-cell'
import { useHideFinance, FINANCE_MASK } from '@/shared/components/money'

interface EditableCellProps {
  value: string
  onSave: (value: string) => Promise<void>
  type?: 'text' | 'email' | 'number'
  prefix?: string
  placeholder?: string
  className?: string
  required?: boolean
  disabled?: boolean
  disabledHint?: string
  displayValue?: string
}

export function EditableCell({
  value,
  onSave,
  type = 'text',
  prefix,
  placeholder,
  className = '',
  required,
  disabled,
  disabledHint,
  displayValue,
}: EditableCellProps) {
  const hideFinance = useHideFinance()
  const formattedValue = displayValue ?? value
  const visibleValue =
    prefix && hideFinance
      ? FINANCE_MASK
      : prefix && formattedValue
        ? `${prefix}${formattedValue}`
        : formattedValue

  return (
    <InlineTextCell
      value={value}
      onSave={onSave}
      type={type}
      discardOnError={type === 'number'}
      prefix={prefix}
      required={required}
      placeholder={placeholder}
      className={className}
      disabled={disabled || !!(prefix && hideFinance)}
      disabledHint={prefix && hideFinance ? 'Finance is hidden' : disabledHint}
      displayValue={visibleValue || undefined}
    />
  )
}
