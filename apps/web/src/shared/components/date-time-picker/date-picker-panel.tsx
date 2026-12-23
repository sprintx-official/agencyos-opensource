import { CalendarDays, ChevronDown, ChevronUp, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { addDaysDateOnly, todayDateOnly } from '@/shared/lib/date-only'
import { calendarMonthDays } from './date-time-picker-utils'
import { datePickerOptions, parsePickerDate } from './date-picker-options'
import './date-picker.css'

interface Props {
  value: string
  anchor: RefObject<HTMLElement | null>
  onChoose: (date: string) => void | Promise<void>
  onClose: (restoreFocus?: boolean) => void
  min?: string
  max?: string
  busy?: boolean
  clearable?: boolean
  footer?: ReactNode
  options?: Array<{
    label: string
    date: string
    hint: string
    disabled?: boolean
    onChoose?: () => void
  }>
  label?: string
  showOptions?: boolean
  showInput?: boolean
  side?: 'bottom' | 'right'
}

export function DatePickerPanel({
  value,
  anchor,
  onChoose,
  onClose,
  min,
  max,
  busy,
  clearable = true,
  footer,
  options = datePickerOptions(),
  label = 'Choose date',
  showOptions = true,
  showInput = true,
  side = 'bottom',
}: Props) {
  const createPortal = useModalPortal(() => {
    onClose()
  })
  const panelRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const pendingFocus = useRef<string | null>(null)
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState('')
  const [month, setMonth] = useState(() => new Date(`${value || todayDateOnly()}T12:00:00`))
  const [position, setPosition] = useState({ top: 8, left: 8 })
  const today = todayDateOnly()
  const days = calendarMonthDays(month)
  const preferredDay = value || today
  const tabDay = days.some((day) => todayDateOnly(day) === preferredDay)
    ? preferredDay
    : todayDateOnly(new Date(month.getFullYear(), month.getMonth(), 1))
  const unavailable = (date: string) => !!date && ((!!min && date < min) || (!!max && date > max))

  useLayoutEffect(() => {
    function place() {
      const rect = anchor.current?.getBoundingClientRect()
      const panel = panelRef.current?.getBoundingClientRect()
      if (!rect || !panel) return
      if (side === 'right') {
        setPosition({
          left: Math.max(8, Math.min(rect.right + 4, window.innerWidth - panel.width - 8)),
          top: Math.max(8, Math.min(rect.top, window.innerHeight - panel.height - 8)),
        })
        return
      }
      const below = rect.bottom + 4
      setPosition({
        left: Math.max(8, Math.min(rect.left, window.innerWidth - panel.width - 8)),
        top: Math.max(
          8,
          Math.min(
            below + panel.height <= window.innerHeight - 8 ? below : rect.top - panel.height - 4,
            window.innerHeight - panel.height - 8,
          ),
        ),
      })
    }
    place()
    inputRef.current?.focus()
    inputRef.current?.select()
    function outside(event: PointerEvent) {
      if (
        !panelRef.current?.contains(event.target as Node) &&
        !anchor.current?.contains(event.target as Node)
      )
        onClose(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && event.target !== anchor.current) {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape, true)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    if (panelRef.current) observer?.observe(panelRef.current)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape, true)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      observer?.disconnect()
    }
  }, [anchor, onClose, side])

  useLayoutEffect(() => {
    if (!pendingFocus.current) return
    panelRef.current
      ?.querySelector<HTMLButtonElement>(`[data-day="${pendingFocus.current}"]`)
      ?.focus()
    pendingFocus.current = null
  }, [month])

  async function choose(date: string, customChoose?: () => void) {
    if (busy || unavailable(date)) return
    try {
      setError('')
      setDraft(date)
      if (customChoose) customChoose()
      else await onChoose(date)
    } catch (error) {
      setError(error instanceof RangeError ? error.message : 'Could not save. Try again.')
    }
  }
  function submit() {
    const date = draft.trim() ? parsePickerDate(draft) : ''
    if (date === null) setError('Enter a valid date as YYYY-MM-DD or a shortcut such as tomorrow.')
    else if (unavailable(date)) setError('Choose a date within the allowed range.')
    else if (!date && !clearable) setError('Choose a date.')
    else void choose(date)
  }
  function moveMonth(delta: number) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))
  }
  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label={label}
      aria-busy={busy}
      data-date-time-picker-panel
      className={showOptions ? 'date-picker-panel' : 'date-picker-panel date-picker-panel--compact'}
      style={position}
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onBlur={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      {showInput && (
        <div className="date-picker-input-row">
          <CalendarDays size={15} aria-hidden="true" />
          <input
            ref={inputRef}
            aria-label="Date"
            aria-invalid={!!error}
            disabled={busy}
            placeholder="Date"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value)
              setError('')
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                submit()
              }
            }}
          />
          <button type="button" aria-label="Close date picker" onClick={() => onClose()}>
            <X size={14} />
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="date-picker-error">
          {error}
        </p>
      )}
      <div className="date-picker-body">
        {showOptions && (
          <div className="date-picker-shortcuts">
            {options.map((option) => (
              <button
                type="button"
                key={option.label}
                disabled={busy || option.disabled || unavailable(option.date)}
                onClick={() => void choose(option.date, option.onChoose)}
              >
                <span>{option.label}</span>
                <span className="date-picker-hint">{option.hint}</span>
              </button>
            ))}
          </div>
        )}
        <div className="date-picker-calendar">
          <div className="date-picker-month">
            <span aria-live="polite">
              {month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              className="date-picker-today"
              onClick={() => setMonth(new Date(`${today}T12:00:00`))}
            >
              Today
            </button>
            <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}>
              <ChevronUp size={16} />
            </button>
            <button type="button" aria-label="Next month" onClick={() => moveMonth(1)}>
              <ChevronDown size={16} />
            </button>
          </div>
          <div className="date-picker-grid" key={`${month.getFullYear()}-${month.getMonth()}`}>
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
              <span key={day} className="date-picker-weekday">
                {day}
              </span>
            ))}
            {days.map((day) => {
              const date = todayDateOnly(day)
              return (
                <button
                  type="button"
                  key={date}
                  data-day={date}
                  aria-label={day.toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                  aria-pressed={date === value}
                  aria-current={date === today ? 'date' : undefined}
                  tabIndex={date === tabDay ? 0 : -1}
                  disabled={busy || unavailable(date)}
                  className={`${day.getMonth() !== month.getMonth() ? 'date-picker-outside' : ''} ${date === today ? 'date-picker-current' : ''} ${date === value ? 'date-picker-selected' : ''}`}
                  onClick={() => void choose(date)}
                  onKeyDown={(event) => {
                    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[
                      event.key
                    ]
                    if (delta === undefined) return
                    event.preventDefault()
                    const next = addDaysDateOnly(date, delta)
                    const target = panelRef.current?.querySelector<HTMLButtonElement>(
                      `[data-day="${next}"]`,
                    )
                    if (target) target.focus()
                    else {
                      pendingFocus.current = next
                      setMonth(new Date(`${next}T12:00:00`))
                    }
                  }}
                >
                  {day.getDate()}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      {((clearable && value) || footer) && (
        <div className="date-picker-footer">
          {clearable && value && (
            <button type="button" disabled={busy} onClick={() => void choose('')}>
              Clear date
            </button>
          )}
          {footer}
        </div>
      )}
    </div>,
    document.body,
  )
}
