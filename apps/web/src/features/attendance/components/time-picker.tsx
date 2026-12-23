import { SelectMenu } from '@/shared/components/select-menu'

interface Props {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  ariaLabel?: string
}

function parse(value: string): { h12: number; minute: number; period: 'AM' | 'PM' } {
  if (!value) return { h12: 12, minute: 0, period: 'AM' }
  const [hStr, mStr] = value.split(':')
  const h24 = Number(hStr)
  const minute = Number(mStr)
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return { h12, minute, period }
}

function format(h12: number, minute: number, period: 'AM' | 'PM'): string {
  let h24 = h12 % 12
  if (period === 'PM') h24 += 12
  return `${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

const selectClass = 'min-w-0! px-2! py-1.5! h-9'

const HOURS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))
const MINUTES = Array.from({ length: 60 }, (_, i) => ({
  value: String(i),
  label: String(i).padStart(2, '0'),
}))
const PERIODS = [
  { value: 'AM', label: 'AM' },
  { value: 'PM', label: 'PM' },
] as const

export function TimePicker({ value, onChange, disabled, ariaLabel }: Props) {
  const { h12, minute, period } = parse(value)

  function emit(h: number, m: number, p: 'AM' | 'PM') {
    onChange(format(h, m, p))
  }

  return (
    <div className="inline-flex items-center gap-1" aria-label={ariaLabel}>
      <SelectMenu
        disabled={disabled}
        value={String(h12)}
        options={HOURS}
        onChange={(v) => emit(Number(v), minute, period)}
        className={selectClass}
        ariaLabel="Hour"
      />
      <span className="text-sm text-muted">:</span>
      <SelectMenu
        disabled={disabled}
        value={String(minute)}
        options={MINUTES}
        onChange={(v) => emit(h12, Number(v), period)}
        className={selectClass}
        ariaLabel="Minute"
      />
      <SelectMenu
        disabled={disabled}
        value={period}
        options={PERIODS}
        onChange={(v) => emit(h12, minute, v)}
        className={selectClass}
        ariaLabel="AM or PM"
      />
    </div>
  )
}
