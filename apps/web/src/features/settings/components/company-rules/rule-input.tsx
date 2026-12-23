import { LEAVE_TYPES, LEAVE_TYPE_LABELS } from '@agencyos/types'
import { SelectMenu } from '@/shared/components/select-menu'
import { inputClass } from '@/shared/lib/constants'
import { BASIS_OPTIONS, WEEKDAY_OPTIONS, type RULE_GROUPS } from './rule-fields'

type Field = (typeof RULE_GROUPS)[number]['fields'][number]

interface Props {
  field: Field
  value: unknown
  invalid: boolean
  onChange: (value: never) => void
}

function Chips<T extends string | number>({
  options,
  selected,
  onChange,
}: {
  options: { value: T; label: string }[]
  selected: T[]
  onChange: (next: T[]) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const active = selected.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() =>
              onChange(
                active
                  ? selected.filter((value) => value !== option.value)
                  : [...selected, option.value],
              )
            }
            className={`h-8 min-w-11 cursor-pointer rounded-full px-3 text-xs font-medium transition ${
              active
                ? 'bg-ink text-surface'
                : 'border border-border bg-white text-muted hover:bg-warm'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function RuleInput({ field, value, invalid, onChange }: Props) {
  const id = `rule-${field.key}`
  const set = onChange as (next: unknown) => void

  if (field.kind === 'days') {
    return <Chips options={WEEKDAY_OPTIONS} selected={value as number[]} onChange={set} />
  }
  if (field.kind === 'leaveTypes') {
    const options = LEAVE_TYPES.map((type) => ({ value: type, label: LEAVE_TYPE_LABELS[type] }))
    return <Chips options={options} selected={value as typeof LEAVE_TYPES} onChange={set} />
  }
  if (field.kind === 'basis') {
    return (
      <SelectMenu
        id={id}
        ariaLabel={field.label}
        value={value as string}
        options={BASIS_OPTIONS}
        onChange={set}
        className="w-full"
      />
    )
  }
  if (field.kind === 'toggle') {
    return (
      <label className="flex h-9 cursor-pointer items-center gap-2 text-sm text-ink">
        <input
          id={id}
          type="checkbox"
          checked={value as boolean}
          onChange={(event) => set(event.target.checked)}
          className="h-4 w-4 cursor-pointer accent-ink"
        />
        {value ? 'On' : 'Off'}
      </label>
    )
  }
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type={field.kind}
        inputMode={field.kind === 'number' ? 'decimal' : undefined}
        aria-invalid={invalid}
        aria-describedby={`${id}-error`}
        value={String(value)}
        onChange={(event) => set(event.target.value)}
        className={`${inputClass} ${field.kind === 'text' ? '' : 'max-w-36'} ${invalid ? 'border-destructive' : ''}`}
      />
      {field.unit && <span className="whitespace-nowrap text-xs text-muted">{field.unit}</span>}
    </div>
  )
}
