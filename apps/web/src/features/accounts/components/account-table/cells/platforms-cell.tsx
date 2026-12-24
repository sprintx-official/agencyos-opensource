import { useRef, useState } from 'react'
import { platformStyle } from '@/shared/lib/constants'
import type { Platform } from '@agencyos/types'
import { DropdownPopover } from './dropdown-popover'

const PLATFORMS: Platform[] = [
  'WHATSAPP',
  'SLACK',
  'EMAIL',
  'UPWORK',
  'FIVERR',
  'TEAMS',
  'TELEGRAM',
  'LINKEDIN',
  'WEBSITE',
  'DIRECT',
  'OTHER',
]

interface PlatformsCellProps {
  value: Platform[]
  onChange: (value: Platform[]) => Promise<void>
}

export function PlatformsCell({ value, onChange }: PlatformsCellProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  function toggle(p: Platform) {
    const next = value.includes(p) ? value.filter((x) => x !== p) : [...value, p]
    void onChange(next)
  }

  return (
    <>
      <button
        data-manage-value="accounts"
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-left w-full hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 cursor-pointer"
      >
        {value.length === 0 ? (
          <span className="text-[11px] text-muted">—</span>
        ) : (
          <div className="flex gap-1 flex-wrap">
            {value.slice(0, 3).map((p) => {
              const s = platformStyle[p]
              return (
                <span
                  key={p}
                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${s?.bg ?? 'bg-gray-50'} ${s?.text ?? 'text-gray-600'}`}
                >
                  {s?.label ?? p}
                </span>
              )
            })}
            {value.length > 3 && (
              <span className="text-[10px] text-muted">+{value.length - 3}</span>
            )}
          </div>
        )}
      </button>
      <DropdownPopover
        triggerRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        minWidth={180}
      >
        {PLATFORMS.map((p) => {
          const checked = value.includes(p)
          return (
            <label
              key={p}
              className="flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-warm transition-colors cursor-pointer"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(p)}
                className="cursor-pointer"
              />
              {platformStyle[p]?.label ?? p}
            </label>
          )
        })}
      </DropdownPopover>
    </>
  )
}
