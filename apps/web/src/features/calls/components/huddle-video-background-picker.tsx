import { Check, ChevronUp } from 'lucide-react'
import { useRef, useState } from 'react'
import type { CallVideoBackgroundPreference } from '@agencyos/types'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/utils'
import {
  getVideoBackgroundOptionId,
  VIDEO_BACKGROUND_OPTIONS,
} from '../lib/background-video-options'
import { selectVideoBackgroundPreference } from '../lib/huddle-runtime'
import { useHuddleStore } from '../store/huddle-store'
import { useClickOutside } from '../../../shared/hooks/use-click-outside'

async function chooseBackground(preference: CallVideoBackgroundPreference): Promise<boolean> {
  const result = await selectVideoBackgroundPreference(preference)
  if (result.status === 'pending') {
    toast.info('Background will apply when your camera is on')
  } else if (result.status === 'unsupported') {
    toast.error('Video backgrounds are not supported in this browser')
  } else if (result.status === 'failed' || result.status === 'failed-reset') {
    toast.error('Could not apply that background. Your camera was restored.')
  } else if (result.status === 'active-local-only' || result.status === 'pending-local-only') {
    toast.error('Background applied, but account sync failed')
  }
  return (
    result.status === 'active' ||
    result.status === 'active-local-only' ||
    result.status === 'pending' ||
    result.status === 'pending-local-only'
  )
}

export function HuddleVideoBackgroundPicker({
  onSelect,
  tone = 'light',
}: {
  onSelect?: () => void
  tone?: 'light' | 'dark'
}) {
  const preference = useHuddleStore((s) => s.videoBackgroundPreference)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const selectedId = getVideoBackgroundOptionId(preference)

  return (
    <div className="grid max-h-80 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4">
      {VIDEO_BACKGROUND_OPTIONS.map((option) => {
        const selected = option.id === selectedId
        return (
          <button
            key={option.id}
            type="button"
            onClick={async () => {
              setPendingId(option.id)
              try {
                if (await chooseBackground(option.preference)) onSelect?.()
              } finally {
                setPendingId(null)
              }
            }}
            disabled={pendingId === option.id}
            aria-busy={pendingId === option.id}
            aria-pressed={selected}
            className={cn(
              'group min-w-0 rounded-lg border p-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:cursor-wait disabled:opacity-60',
              tone === 'dark'
                ? selected
                  ? 'border-white/60 bg-white/[0.10]'
                  : 'border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08]'
                : selected
                  ? 'border-ink bg-ink/[0.04]'
                  : 'border-border bg-white hover:border-ink/30 hover:bg-surface',
            )}
          >
            <span
              className={cn(
                'relative mb-1 block aspect-video overflow-hidden rounded-md ring-1 ring-black/5',
                option.swatchClassName,
              )}
            >
              {selected && (
                <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-ink text-white">
                  <Check className="size-3" />
                </span>
              )}
            </span>
            <span
              className={cn(
                'block truncate text-[10px] font-medium',
                tone === 'dark' ? 'text-white/80' : 'text-ink',
              )}
            >
              {option.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function HuddleVideoBackgroundMenu() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useClickOutside(ref, () => setOpen(false))

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Choose video background"
        className="flex h-9 w-5 items-center justify-center rounded-lg bg-slate-700 text-slate-300 transition-colors hover:bg-slate-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <ChevronUp className="h-3 w-3" />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 z-50 mb-2 w-80 overflow-hidden rounded-xl border border-white/[0.08] bg-[#18181b] p-2 shadow-xl">
          <p className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/40">
            Video background
          </p>
          <HuddleVideoBackgroundPicker tone="dark" onSelect={() => setOpen(false)} />
        </div>
      )}
    </div>
  )
}
