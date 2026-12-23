import { useRef, useState } from 'react'
import { ChevronUp, Check } from 'lucide-react'
import { useClickOutside } from '../../../shared/hooks/use-click-outside'
import { useDevices } from '../hooks/use-devices'
import { switchDevice } from '../hooks/use-huddle'

export function HuddleMicMenu() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { mics, selected, select } = useDevices()

  useClickOutside(ref, () => setOpen(false))

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Choose microphone"
        className="flex h-9 w-5 items-center justify-center rounded-lg bg-slate-700 text-slate-300 transition-colors hover:bg-slate-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <ChevronUp className="h-3 w-3" />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 z-50 mb-2 min-w-52 max-w-72 overflow-hidden rounded-xl border border-white/[0.08] bg-[#18181b] py-1 shadow-xl">
          <p className="px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/40">
            Microphone
          </p>
          {mics.length === 0 && (
            <p className="px-3 py-1.5 text-xs text-white/40">No microphones found</p>
          )}
          {mics.map((m) => {
            const isSelected = m.deviceId === selected.mic
            return (
              <button
                key={m.deviceId}
                type="button"
                onClick={() => {
                  select('audioinput', m.deviceId)
                  void switchDevice('audioinput', m.deviceId)
                  setOpen(false)
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-white/80 transition-colors hover:bg-white/[0.06]"
              >
                <Check
                  className={`h-3 w-3 shrink-0 ${isSelected ? 'text-green-400' : 'text-transparent'}`}
                />
                <span className="truncate">{m.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
