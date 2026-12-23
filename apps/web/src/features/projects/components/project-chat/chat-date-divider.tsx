import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { DatePickerPanel } from '@/shared/components/date-time-picker/date-picker-panel'
import { addDaysDateOnly, todayDateOnly } from '@/shared/lib/date-only'
import type { JumpTarget } from './use-chat-jump-to-date'

const MENU_HEIGHT = 260
const MENU_WIDTH = 208

function formatDateSeparator(dateStr: string) {
  const date = new Date(dateStr)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)

  if (date.toDateString() === today.toDateString()) return 'Today'
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  const day = date.getDate()
  const suffix =
    day % 100 >= 11 && day % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][day % 10] ?? 'th')
  const weekday = date.toLocaleDateString('en-US', { weekday: 'long' })
  const month = date.toLocaleDateString('en-US', { month: 'long' })
  return `${weekday}, ${month} ${day}${suffix}`
}

const PILL = 'rounded-full border border-border px-3 py-1 text-[12px] font-medium text-ink'

function quickJumps(): Array<{ label: string; target: JumpTarget }> {
  const today = todayDateOnly()
  const lastMonth = new Date()
  lastMonth.setMonth(lastMonth.getMonth() - 1)
  return [
    { label: 'Today', target: { date: today } },
    { label: 'Yesterday', target: { date: addDaysDateOnly(today, -1) } },
    { label: 'Last week', target: { date: addDaysDateOnly(today, -7) } },
    { label: 'Last month', target: { date: todayDateOnly(lastMonth) } },
    { label: 'First message', target: 'first' },
  ]
}

export function ChatDateDivider({
  sentAt,
  onJump,
}: {
  sentAt: string
  onJump?: (target: JumpTarget) => void
}) {
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null)
  const [pickingDate, setPickingDate] = useState(false)
  const pillRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const open = menuStyle !== null
  const pickRowRef = useRef<HTMLButtonElement>(null)
  const label = formatDateSeparator(sentAt)

  const close = () => {
    setMenuStyle(null)
    setPickingDate(false)
  }

  const jump = (target: JumpTarget) => {
    close()
    onJump?.(target)
  }

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      const target = event.target as Element
      if (pillRef.current?.contains(target) || menuRef.current?.contains(target)) return
      if (target.closest('[data-date-time-picker-panel]')) return
      close()
    }
    const scroll = (event: Event) => {
      const target = event.target as Element | Document
      if (target instanceof Element && target.closest('[data-date-time-picker-panel]')) return
      close()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', scroll, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', scroll, true)
    }
  }, [open])

  if (!onJump) {
    return (
      <div className="flex items-center gap-4 px-5 py-4">
        <div className="flex-1 h-px bg-border" />
        <span className={`bg-white ${PILL}`}>{label}</span>
        <div className="flex-1 h-px bg-border" />
      </div>
    )
  }

  return (
    <div className="flex items-center gap-4 px-5 py-4">
      <div className="flex-1 h-px bg-border" />
      <button
        ref={pillRef}
        type="button"
        onClick={(event) => {
          if (open) return close()
          const rect = event.currentTarget.getBoundingClientRect()
          const left = Math.max(8, rect.left + rect.width / 2 - MENU_WIDTH / 2)
          setMenuStyle(
            rect.bottom + MENU_HEIGHT > window.innerHeight
              ? { left, bottom: window.innerHeight - rect.top + 4 }
              : { left, top: rect.bottom + 4 },
          )
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex cursor-pointer items-center gap-1.5 transition-colors ${PILL} ${
          open ? 'bg-ink/[0.06]' : 'bg-white hover:bg-ink/[0.06]'
        }`}
      >
        {label}
        <ChevronDown className="size-3.5 text-muted" aria-hidden />
      </button>
      {menuStyle &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ ...menuStyle, width: MENU_WIDTH }}
            className="fixed z-50 rounded-lg border border-border bg-white py-1 shadow-lg"
          >
            <div className="px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
              Jump to
            </div>
            {quickJumps().map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => jump(item.target)}
                className="w-full cursor-pointer px-3 py-1.5 text-left text-[13px] text-ink hover:bg-ink/[0.06]"
              >
                {item.label}
              </button>
            ))}
            <div className="mt-1 border-t border-border pt-1">
              <button
                ref={pickRowRef}
                type="button"
                role="menuitem"
                aria-haspopup="dialog"
                aria-expanded={pickingDate}
                onClick={() => setPickingDate((v) => !v)}
                className={`flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left text-[13px] text-ink hover:bg-ink/[0.06] ${
                  pickingDate ? 'bg-ink/[0.06]' : ''
                }`}
              >
                Pick a specific date
                <ChevronRight className="size-3.5 text-muted" aria-hidden />
              </button>
            </div>
          </div>,
          document.body,
        )}
      <div className="flex-1 h-px bg-border" />
      {open && pickingDate && (
        <DatePickerPanel
          value=""
          anchor={pickRowRef}
          side="right"
          label="Pick a specific date"
          max={todayDateOnly()}
          clearable={false}
          showOptions={false}
          showInput={false}
          onChoose={(date) => jump({ date })}
          onClose={() => setPickingDate(false)}
        />
      )}
    </div>
  )
}
