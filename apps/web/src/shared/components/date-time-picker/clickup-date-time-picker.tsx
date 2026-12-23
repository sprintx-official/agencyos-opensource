import { CalendarDays } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { DatePickerPanel } from './date-picker-panel'
import { SelectMenu } from '@/shared/components/select-menu'
import { todayDateOnly } from '@/shared/lib/date-only'
import { quickReminderDate, type QuickReminderKey } from './date-time-picker-utils'

interface ClickupDateTimePickerProps {
  value: string | null
  onChange: (value: string) => void
  minDate?: Date
  placeholder?: string
}

const quickOptions: Array<{ key: QuickReminderKey; label: string }> = [
  { key: 'twenty-minutes', label: 'In 20 minutes' },
  { key: 'two-hours', label: 'In 2 hours' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'next-week', label: 'Next week' },
]

const hourOptions = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: String(index + 1),
}))
const minuteOptions = Array.from({ length: 60 }, (_, index) => ({
  value: String(index),
  label: String(index).padStart(2, '0'),
}))
const periodOptions = [
  { value: 'AM', label: 'AM' },
  { value: 'PM', label: 'PM' },
]
const timeSelectClass = 'min-w-0! h-8 px-2! py-0! text-xs rounded-md!'

function displayValue(value: string | null, placeholder: string) {
  if (!value) return placeholder
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return placeholder
  return parsed.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

export function ClickupDateTimePicker({
  value,
  onChange,
  minDate,
  placeholder = 'Choose date and time',
}: ClickupDateTimePickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const initial = useMemo(() => {
    const parsed = value ? new Date(value) : quickReminderDate('twenty-minutes')
    return Number.isNaN(parsed.getTime()) ? quickReminderDate('twenty-minutes') : parsed
  }, [value])
  const [selected, setSelected] = useState(initial)
  const close = useCallback((restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])

  const emit = (next: Date) => {
    if (minDate && next < minDate) return
    setSelected(next)
    onChange(next.toISOString())
  }

  const chooseQuick = (key: QuickReminderKey) => {
    const next = quickReminderDate(key)
    if (minDate && next < minDate) return
    emit(next)
    close()
  }

  const chooseDay = (day: Date) => {
    const next = new Date(selected)
    next.setFullYear(day.getFullYear(), day.getMonth(), day.getDate())
    if (minDate && next < minDate) throw new RangeError('Choose a later time.')
    emit(next)
  }

  const updateTime = (part: 'hour' | 'minute' | 'period', rawValue: string) => {
    const next = new Date(selected)
    const isPm = next.getHours() >= 12
    if (part === 'hour') {
      const hour = Number(rawValue) % 12
      next.setHours(hour + (isPm ? 12 : 0))
    } else if (part === 'minute') {
      next.setMinutes(Number(rawValue))
    } else {
      const hour = next.getHours() % 12
      next.setHours(hour + (rawValue === 'PM' ? 12 : 0))
    }
    next.setSeconds(0, 0)
    emit(next)
  }

  const selectedHour = selected.getHours() % 12 || 12
  const selectedPeriod = selected.getHours() >= 12 ? 'PM' : 'AM'

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (open) close()
          else {
            setSelected(initial)
            setOpen(true)
          }
        }}
        className="flex h-10 w-full items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-left text-sm text-slate-700 transition hover:border-slate-300 focus:border-slate-400 focus:outline-none"
      >
        <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
        <span className={value ? '' : 'text-slate-400'}>{displayValue(value, placeholder)}</span>
      </button>
      {open && (
        <DatePickerPanel
          value={todayDateOnly(selected)}
          anchor={triggerRef}
          label="Choose date and time"
          clearable={false}
          min={minDate ? todayDateOnly(minDate) : undefined}
          onClose={close}
          onChoose={(date) => chooseDay(new Date(`${date}T12:00:00`))}
          options={quickOptions.map((option) => {
            const date = quickReminderDate(option.key)
            return {
              label: option.label,
              disabled: minDate ? date < minDate : false,
              date: todayDateOnly(date),
              hint: date.toLocaleString([], {
                weekday: 'short',
                hour: 'numeric',
                minute: '2-digit',
              }),
              onChoose: () => chooseQuick(option.key),
            }
          })}
          footer={
            <div className="ml-auto flex items-center gap-1">
              <SelectMenu
                ariaLabel="Hour"
                value={String(selectedHour)}
                options={hourOptions}
                onChange={(value) => updateTime('hour', value)}
                className={timeSelectClass}
              />
              <span className="text-slate-400">:</span>
              <SelectMenu
                ariaLabel="Minute"
                value={String(selected.getMinutes())}
                options={minuteOptions}
                onChange={(value) => updateTime('minute', value)}
                className={timeSelectClass}
              />
              <SelectMenu
                ariaLabel="Period"
                value={selectedPeriod}
                options={periodOptions}
                onChange={(value) => updateTime('period', value)}
                className={timeSelectClass}
              />
            </div>
          }
        />
      )}
    </div>
  )
}
