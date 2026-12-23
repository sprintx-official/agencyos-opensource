import { useRef, useState } from 'react'
import { ChevronUp, PhoneOff } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { useClickOutside } from '@/shared/hooks/use-click-outside'

interface Props {
  onLeave: () => void
  onEndForEveryone: () => void
  canEndForEveryone: boolean
}

export function HuddleLeaveControl({ onLeave, onEndForEveryone, canEndForEveryone }: Props) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useClickOutside(menuRef, () => {
    setOpen(false)
    setConfirming(false)
  })

  if (!canEndForEveryone) {
    return (
      <button
        onClick={onLeave}
        aria-label="Leave huddle"
        className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white transition-all duration-150 hover:scale-105 hover:bg-red-500 active:scale-95 active:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <PhoneOff className="h-4 w-4" />
      </button>
    )
  }

  return (
    <div ref={menuRef} className="relative flex items-center">
      <button
        onClick={onLeave}
        aria-label="Leave huddle"
        className="flex h-10 items-center rounded-l-xl bg-red-600 pl-3 pr-2 text-white transition-colors hover:bg-red-500 active:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <PhoneOff className="h-4 w-4" />
      </button>
      <button
        onClick={() => {
          setConfirming(false)
          setOpen((v) => !v)
        }}
        aria-label="Leave or end huddle options"
        aria-expanded={open}
        className="flex h-10 w-7 items-center justify-center rounded-r-xl border-l border-red-800/60 bg-red-600 text-white transition-colors hover:bg-red-500 active:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <ChevronUp className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute bottom-full right-0 z-50 mb-2 w-56 overflow-hidden rounded-xl border border-white/[0.08] bg-[#1f1f23] shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
          <button
            onClick={() => {
              setOpen(false)
              onLeave()
            }}
            className="block w-full px-4 py-2.5 text-left text-sm text-white/85 transition-colors hover:bg-white/[0.06]"
          >
            Leave huddle
          </button>
          {confirming ? (
            <button
              onClick={() => {
                setOpen(false)
                setConfirming(false)
                onEndForEveryone()
              }}
              className="block w-full border-t border-white/[0.06] bg-red-600/10 px-4 py-2.5 text-left text-sm font-medium text-red-300 transition-colors hover:bg-red-600/20"
            >
              End for everyone — confirm?
            </button>
          ) : (
            <button
              onClick={() => setConfirming(true)}
              className="block w-full border-t border-white/[0.06] px-4 py-2.5 text-left text-sm font-medium text-red-400 transition-colors hover:bg-white/[0.06]"
            >
              End huddle for everyone
            </button>
          )}
        </div>
      )}
    </div>
  )
}
