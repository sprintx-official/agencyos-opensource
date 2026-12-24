import { SelectMenu } from '@/shared/components/select-menu'
import { BENCH_REASONS } from '../bench-reasons'
import type { BenchReason } from '@agencyos/types'
import { useEffect, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { useDeclareBench } from '../api'
import {
  decimalHoursToParts,
  DurationFields,
  durationPartsToHours,
  formatDuration,
} from './duration-fields'

const EDGE_GAP = 12
const PANEL_GAP = 8
const PANEL_WIDTH = 280
const PANEL_HEIGHT_ESTIMATE = 190

interface PanelPosition {
  left: number
  top: number
  width: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function panelPosition(anchor: HTMLElement): PanelPosition {
  const rect = anchor.getBoundingClientRect()
  const width = Math.min(PANEL_WIDTH, window.innerWidth - EDGE_GAP * 2)
  const maxLeft = window.innerWidth - width - EDGE_GAP
  const left = clamp(rect.right - width, EDGE_GAP, maxLeft)
  const above = rect.top - PANEL_HEIGHT_ESTIMATE - PANEL_GAP
  const below = rect.bottom + PANEL_GAP
  const maxTop = window.innerHeight - PANEL_HEIGHT_ESTIMATE - EDGE_GAP
  const top = above >= EDGE_GAP ? above : clamp(below, EDGE_GAP, Math.max(EDGE_GAP, maxTop))

  return { left, top, width }
}

export function DeclareBenchPopover({ date, maxHours }: { date: string; maxHours: number }) {
  const createPortal = useModalPortal(() => {
    setOpen(false)
  })
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<PanelPosition | null>(null)
  const [duration, setDuration] = useState(() => decimalHoursToParts(maxHours))
  const [reason, setReason] = useState<BenchReason>('NO_ASSIGNED_WORK')
  const [note, setNote] = useState('')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const mutation = useDeclareBench()
  const durationHours = durationPartsToHours(duration)
  const minutes = Number(duration.minutes) || 0
  const canSubmit = durationHours > 0 && durationHours <= maxHours && minutes >= 0 && minutes < 60

  useEffect(() => {
    setDuration(decimalHoursToParts(maxHours))
    if (maxHours <= 0) setOpen(false)
  }, [maxHours])

  useEffect(() => {
    if (!open) return

    const update = () => {
      if (buttonRef.current) setPosition(panelPosition(buttonRef.current))
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }

    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [open])

  const submit = () => {
    if (!canSubmit) return
    mutation.mutate(
      { date, hours: durationHours, reason, note },
      {
        onSuccess: () => {
          setOpen(false)
          setNote('')
        },
      },
    )
  }

  const toggle = () => {
    if (!open && buttonRef.current) setPosition(panelPosition(buttonRef.current))
    setOpen((v) => !v)
  }

  return (
    <div className="relative">
      <button
        data-manage="attendance"
        ref={buttonRef}
        type="button"
        onClick={toggle}
        disabled={maxHours <= 0}
        title={maxHours <= 0 ? 'No remaining time available for bench' : undefined}
        className="rounded-md border border-border px-2 py-1 text-[11px] font-medium text-ink hover:bg-warm disabled:cursor-not-allowed disabled:opacity-50"
      >
        Declare bench
      </button>
      {open &&
        position &&
        createPortal(
          <div
            ref={panelRef}
            className="fixed z-[1000] max-h-[calc(100vh-24px)] overflow-y-auto rounded-lg border border-border bg-white p-3 shadow-lg"
            style={{ left: position.left, top: position.top, width: position.width }}
          >
            <div className="space-y-2">
              <DurationFields value={duration} onChange={setDuration} maxHours={maxHours} />
              <label className="text-[11px] text-muted">
                Reason
                <SelectMenu
                  value={reason}
                  options={BENCH_REASONS}
                  onChange={setReason}
                  ariaLabel="Reason"
                  className="mt-1 w-full"
                />
              </label>
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              placeholder="Optional note"
              rows={2}
              className="mt-2 w-full resize-none rounded-md border border-border px-2 py-1 text-xs text-ink"
            />
            <div className="mt-1 text-[11px] text-muted">
              Max {formatDuration(maxHours)} remaining
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-1 text-xs text-muted hover:bg-warm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutation.isPending || !canSubmit}
                onClick={submit}
                className="rounded-md bg-ink px-2 py-1 text-xs font-medium text-white disabled:opacity-50"
              >
                Submit
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
