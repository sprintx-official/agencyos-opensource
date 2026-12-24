import { useRef, useState } from 'react'
import { Popover } from '@/shared/components/popover/popover'
import type { AssetDTO } from '../types'
import { STATUS_DOT, STATUS_LABEL, STATUS_TONE } from './asset-helpers'

interface Props {
  asset: AssetDTO
  onMarkRepair: () => void
  onClearRepair: () => void
  onRetire: () => void
  onRestore: () => void
}

const OPT =
  'w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2 cursor-pointer'

export function AssetServiceStatePopover({
  asset,
  onMarkRepair,
  onClearRepair,
  onRetire,
  onRestore,
}: Props) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  const pick = (fn: () => void) => {
    setOpen(false)
    fn()
  }

  const state = asset.serviceState

  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium cursor-pointer hover:opacity-80 ${STATUS_TONE[asset.status]}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[asset.status]}`} />
        {STATUS_LABEL[asset.status]}
        <span className="text-[8px] opacity-60">▾</span>
      </button>
      <Popover anchorRef={ref} open={open} onClose={() => setOpen(false)}>
        <div className="w-52 bg-white border border-border rounded-lg shadow-lg py-1">
          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
            Service state
          </div>

          {state === 'IN_REPAIR' && (
            <button type="button" className={OPT} onClick={() => pick(onClearRepair)}>
              <span className="w-1.5 h-1.5 rounded-full bg-tag-green-text" />
              Back to active
            </button>
          )}

          {state === 'NONE' && (
            <button
              data-manage="assets"
              type="button"
              className={OPT}
              onClick={() => pick(onMarkRepair)}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-tag-amber-text" />
              Mark in repair
            </button>
          )}

          {state === 'RETIRED' ? (
            <button
              data-manage="assets"
              type="button"
              className={OPT}
              onClick={() => pick(onRestore)}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-tag-green-text" />
              Restore to active
            </button>
          ) : (
            <button
              type="button"
              className={`${OPT} text-red-600 hover:bg-red-50`}
              onClick={() => pick(onRetire)}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-muted/60" />
              Retire
            </button>
          )}
        </div>
      </Popover>
    </>
  )
}
