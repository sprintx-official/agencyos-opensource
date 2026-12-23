import { useCallback, useRef, useState, type ComponentPropsWithRef } from 'react'
import { flushSync } from 'react-dom'
import { DatePickerPanel } from './date-picker-panel'
import { datePickerOptions } from './date-picker-options'
import { todayDateOnly } from '@/shared/lib/date-only'

type Props = ComponentPropsWithRef<'input'>

export function DateInput({
  ref,
  onClick,
  onKeyDown,
  onBlur,
  onFocus,
  className,
  ...props
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const skipFocus = useRef(false)
  const [open, setOpen] = useState(false)
  const close = useCallback((restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) {
      skipFocus.current = true
      inputRef.current?.focus()
    }
  }, [])
  const hasTime = props.type === 'datetime-local'
  const [time, setTime] = useState('09:00')
  function show() {
    if (props.disabled || props.readOnly) return
    setTime(inputRef.current?.value.slice(11, 16) || '09:00')
    setOpen(true)
  }
  function commit(date: string, chosenTime = time) {
    const input = inputRef.current
    if (!input) return
    const next = date && hasTime ? `${date}T${chosenTime}` : date
    if (
      next &&
      ((props.min && next < String(props.min)) || (props.max && next > String(props.max)))
    )
      throw new RangeError('Choose a time within the allowed range.')
    skipFocus.current = true
    input.focus()
    flushSync(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, next)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
      setOpen(false)
    })
    input.blur()
  }
  const options: Array<{ label: string; date: string; hint: string }> = datePickerOptions()
  if (hasTime) {
    const later = new Date(Date.now() + 3 * 60 * 60_000)
    options.splice(1, 0, {
      label: 'Later',
      date: todayDateOnly(later),
      hint: later.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
    })
  }
  return (
    <>
      <input
        {...props}
        ref={(node) => {
          inputRef.current = node
          if (typeof ref === 'function') ref(node)
          else if (ref) ref.current = node
        }}
        className={`${className ?? ''} date-picker-native`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onFocus={(event) => {
          onFocus?.(event)
          if (skipFocus.current) {
            skipFocus.current = false
            return
          }
          if (!open) show()
        }}
        onClick={(event) => {
          onClick?.(event)
          if (!event.defaultPrevented) {
            event.preventDefault()
            show()
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            close()
            onKeyDown?.(event)
            return
          }
          if ((event.key === 'ArrowDown' && event.altKey) || event.key === ' ') {
            event.preventDefault()
            show()
          } else onKeyDown?.(event)
        }}
        onBlur={(event) => {
          if (
            open &&
            (event.relatedTarget as HTMLElement | null)?.closest('[data-date-time-picker-panel]')
          ) {
            event.stopPropagation()
            return
          }
          onBlur?.(event)
        }}
      />
      {open && (
        <DatePickerPanel
          value={inputRef.current?.value.slice(0, 10) || ''}
          anchor={inputRef}
          min={String(props.min || '').slice(0, 10)}
          max={String(props.max || '').slice(0, 10)}
          options={options.map((option) =>
            option.label === 'Later'
              ? {
                  ...option,
                  onChoose: () => {
                    const later = new Date(Date.now() + 3 * 60 * 60_000)
                    commit(todayDateOnly(later), later.toTimeString().slice(0, 5))
                  },
                }
              : option,
          )}
          clearable={!props.required}
          onChoose={commit}
          onClose={close}
          footer={
            hasTime ? (
              <label className="flex items-center gap-2 text-xs">
                Time
                <input
                  aria-label="Time"
                  type="time"
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                />
              </label>
            ) : undefined
          }
        />
      )}
    </>
  )
}
