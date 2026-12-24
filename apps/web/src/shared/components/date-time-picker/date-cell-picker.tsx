import { useCanManage } from '@/shared/lib/access'
import { CalendarDays } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { toast } from 'sonner'
import { formatDateOnly, toDateOnly } from '@/shared/lib/date-only'
import { DatePickerPanel } from './date-picker-panel'

interface DateCellPickerProps {
  value: string | null
  onSave: (value: string | null) => Promise<void> | void
  readOnly?: boolean
}

export function DateCellPicker({ value, onSave, readOnly }: DateCellPickerProps) {
  const canManage = useCanManage('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inFlight = useRef(false)
  const restoreFocus = useCallback(() => {
    const cell = triggerRef.current?.closest<HTMLElement>('[data-cell-id]')
    if (cell) cell.focus()
    else triggerRef.current?.focus()
  }, [])
  const close = useCallback(
    (returnFocus = true) => {
      if (inFlight.current) return
      setOpen(false)
      if (returnFocus) restoreFocus()
    },
    [restoreFocus],
  )
  async function choose(date: string) {
    if (inFlight.current) return
    inFlight.current = true
    setSaving(true)
    try {
      if (date !== toDateOnly(value)) await onSave(date ? `${date}T00:00:00.000Z` : null)
      setOpen(false)
      restoreFocus()
    } catch (error) {
      toast.error('Could not save the date. Try again.')
      throw error
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }
  const display = value
    ? formatDateOnly(value, { year: 'numeric', month: 'short', day: 'numeric' })
    : '—'
  if (readOnly || !canManage)
    return <span className="block w-full truncate text-sm text-muted">{display}</span>
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        title="Choose date"
        className="group/date h-6 flex w-full items-center gap-1 rounded-sm px-1 -mx-1 py-0.5 text-left text-sm leading-5 hover:bg-warm/50"
      >
        <span className={`truncate ${value ? '' : 'text-muted'}`}>{display}</span>
        <CalendarDays
          size={12}
          className="ml-auto shrink-0 text-muted opacity-0 group-hover/date:opacity-100 group-focus-visible/date:opacity-100"
        />
      </button>
      {open && (
        <DatePickerPanel
          value={toDateOnly(value)}
          anchor={triggerRef}
          onChoose={choose}
          onClose={close}
          busy={saving}
        />
      )}
    </>
  )
}
