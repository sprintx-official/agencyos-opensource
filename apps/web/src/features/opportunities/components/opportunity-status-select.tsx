import { useState, useRef, useCallback } from 'react'
import { getOpportunityStatusesForType } from '@agencyos/types'
import { opportunityStatusBadge } from '@/shared/lib/constants'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import type { OpportunityStatus, OpportunityType } from '../types'

interface Props {
  status: OpportunityStatus
  type: OpportunityType
  onChange: (status: string) => void
  variant?: 'default' | 'inline'
}

export function OpportunityStatusSelect({ status, type, onChange, variant = 'default' }: Props) {
  const statuses = getOpportunityStatusesForType(type)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(
    ref,
    useCallback(() => setOpen(false), []),
  )
  const badge = opportunityStatusBadge[status] ?? opportunityStatusBadge.INBOX

  return (
    <div className={variant === 'inline' ? 'relative' : 'mb-5 relative'} ref={ref}>
      {variant === 'default' && <span className="text-xs text-muted">Status</span>}
      <button
        onClick={() => setOpen(!open)}
        className={`${variant === 'inline' ? '' : 'mt-1'} inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold cursor-pointer ${badge.bg} ${badge.text}`}
      >
        {badge.label}
        <svg
          className="w-3 h-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 z-10 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
          {statuses.map((s) => {
            const b = opportunityStatusBadge[s]
            return (
              <button
                key={s}
                className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
                  s === status ? 'font-semibold text-ink' : 'text-ink/80'
                }`}
                onClick={() => {
                  if (s !== status) onChange(s)
                  setOpen(false)
                }}
              >
                <span
                  className={`inline-block w-2 h-2 rounded-full mr-2 ${b?.bg ?? 'bg-gray-200'}`}
                />
                {b?.label ?? s}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
