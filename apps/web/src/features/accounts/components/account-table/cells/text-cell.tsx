import { EditableCell } from '../../editable-cell'

interface TextCellProps {
  value: string
  type?: 'text' | 'email'
  disabled?: boolean
  disabledHint?: string
  onSave: (value: string) => Promise<void>
}

export function TextCell({ value, type = 'text', disabled, disabledHint, onSave }: TextCellProps) {
  return (
    <EditableCell
      value={value}
      type={type}
      onSave={onSave}
      disabled={disabled}
      disabledHint={disabledHint}
    />
  )
}
