import { useRef, useState } from 'react'
import { getOpportunityStatusesForType } from '@agencyos/types'
import { opportunityStatusBadge } from '@/shared/lib/constants'
import { DropdownPopover } from '@/features/accounts/components/account-table/cells/dropdown-popover'
import type { OpportunityStatus, OpportunityType } from '../../../types'

interface Props {
  status: OpportunityStatus
  type: OpportunityType
  // Status is a string because the page handler routes LOST through the lost-reason dialog.
  onChange: (status: string) => void
}

export function StatusCell({ status, type, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const statuses = getOpportunityStatusesForType(type)
  const badge = opportunityStatusBadge[status] ?? opportunityStatusBadge.INBOX

  function handlePick(s: string) {
    setOpen(false)
    if (s !== status) onChange(s)
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full cursor-pointer ${badge.bg} ${badge.text}`}
      >
        {badge.label}
        <svg
          className="w-2.5 h-2.5 opacity-70"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <DropdownPopover
        triggerRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        minWidth={160}
      >
        {statuses.map((s) => {
          const b = opportunityStatusBadge[s]
          return (
            <button
              key={s}
              type="button"
              onClick={() => handlePick(s)}
              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
                s === status ? 'font-semibold text-ink' : 'text-ink/80'
              }`}
            >
              <span
                className={`inline-block w-2 h-2 rounded-full mr-2 ${b?.bg ?? 'bg-gray-200'}`}
              />
              {b?.label ?? s}
            </button>
          )
        })}
      </DropdownPopover>
    </>
  )
}
