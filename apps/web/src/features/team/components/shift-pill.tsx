import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import type { ShiftSummary, Shift } from '@/features/attendance/types'
import { useAssignUserShift } from '@/features/attendance/hooks/use-shifts'
import { shiftTimeLabel } from '@/features/attendance/components/date-helpers'

function formatTime(t: string) {
  return shiftTimeLabel(t)
}

export function ShiftPill({
  shift,
  nameOnly = false,
}: {
  shift: ShiftSummary | null | undefined
  nameOnly?: boolean
}) {
  if (!shift) return <span className="text-muted">—</span>
  const schedule = `${formatTime(shift.startTime)}–${formatTime(shift.endTime)}`
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap bg-warm text-ink text-xs font-medium px-2 py-0.5 rounded-full"
      title={nameOnly ? schedule : undefined}
    >
      <span>{shift.name}</span>
      {!nameOnly && (
        <>
          <span className="text-muted">·</span>
          <span className="text-muted tabular-nums">{schedule}</span>
        </>
      )}
    </span>
  )
}

interface ShiftCellProps {
  userId: string
  shift: ShiftSummary | null | undefined
  activeShifts: Shift[]
  shiftsLoading: boolean
  shiftsError: boolean
  canAssign: boolean
}

export function ShiftCell({
  userId,
  shift,
  activeShifts,
  shiftsLoading,
  shiftsError,
  canAssign,
}: ShiftCellProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const assign = useAssignUserShift()

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  if (!canAssign) return <ShiftPill shift={shift} />

  const handleSelect = (shiftId: string | null) => {
    setOpen(false)
    if ((shift?.id ?? null) === shiftId) return
    assign.mutate(
      { userId, shiftId },
      {
        onSuccess: () => toast.success('Shift updated'),
        onError: (err) => {
          const axiosErr = err as AxiosError<{ error?: { message?: string } }>
          toast.error(axiosErr.response?.data?.error?.message || 'Failed to update shift')
        },
      },
    )
  }

  return (
    <div className="relative inline-block" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={assign.isPending}
        className="inline-flex items-center gap-1 hover:bg-warm rounded-full px-1 -mx-1 py-0.5 transition-colors disabled:opacity-50"
      >
        <ShiftPill shift={shift} />
        <svg
          className="w-3 h-3 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 left-0 min-w-[220px] bg-white border border-border rounded-lg shadow-lg py-1 max-h-72 overflow-y-auto">
          {shiftsLoading && <div className="px-3 py-2 text-xs text-muted">Loading shifts…</div>}
          {!shiftsLoading && shiftsError && (
            <div className="px-3 py-2 text-xs text-red-600">Failed to load shifts</div>
          )}
          {!shiftsLoading && !shiftsError && activeShifts.length === 0 && (
            <div className="px-3 py-2 text-xs text-muted">No active shifts</div>
          )}
          {!shiftsLoading && !shiftsError && activeShifts.length > 0 && (
            <>
              <button
                type="button"
                className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
                  !shift ? 'text-ink font-medium' : 'text-muted'
                }`}
                onClick={() => handleSelect(null)}
              >
                No shift
              </button>
              <div className="my-1 border-t border-border" />
              {activeShifts.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
                    shift?.id === s.id ? 'text-ink font-medium bg-warm/60' : 'text-ink'
                  }`}
                  onClick={() => handleSelect(s.id)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span>{s.name}</span>
                    <span className="text-muted tabular-nums">
                      {formatTime(s.startTime)}–{formatTime(s.endTime)}
                    </span>
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}
