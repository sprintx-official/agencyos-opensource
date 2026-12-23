import { useEffect, useRef, useState } from 'react'
import { Clock } from 'lucide-react'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { useDutyControl, type DutyControl } from '../hooks/use-duty-control'
import { DUTY_STATUS } from '../lib/duty-helpers'
import { DutyBody } from './duty-content'
import { DutyModals } from './duty-modals'

function CollapsedRail({ control }: { control: DutyControl }) {
  const meta = DUTY_STATUS[control.state]
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="flex flex-shrink-0 justify-center border-t border-border px-2 py-2.5">
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="dialog"
          aria-expanded={open}
          data-tip={meta.label}
          className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-warm"
        >
          <Clock className="h-[18px] w-[18px]" />
          <span
            className={`absolute right-1 top-1 h-2 w-2 rounded-full border-2 border-surface ${meta.dot}`}
          />
        </button>
        {open && (
          <div className="absolute bottom-full left-full z-50 mb-2 ml-2 w-56 rounded-lg border border-border bg-panel p-3 shadow-lg">
            <DutyBody control={control} orientation="stack" />
          </div>
        )}
      </div>
    </div>
  )
}

export function SidebarDuty({ collapsed }: { collapsed: boolean }) {
  const control = useDutyControl()

  if (control.isLoading) {
    if (collapsed) {
      return (
        <div className="flex flex-shrink-0 justify-center border-t border-border px-2 py-2.5">
          <div className="h-9 w-9 animate-pulse rounded-md bg-warm" />
        </div>
      )
    }
    return (
      <div className="flex-shrink-0 px-3 pb-2 pt-1">
        <div className="rounded-lg border border-border bg-panel p-2.5">
          <div className="h-5 w-full animate-pulse rounded bg-warm" />
        </div>
      </div>
    )
  }

  return (
    <>
      {collapsed ? (
        <CollapsedRail control={control} />
      ) : (
        <div className="flex-shrink-0 px-3 pb-2 pt-1">
          <div className="rounded-lg border border-border bg-panel p-2.5">
            <DutyBody control={control} orientation="stack" density="compact" />
          </div>
        </div>
      )}
      <DutyModals control={control} />
    </>
  )
}
