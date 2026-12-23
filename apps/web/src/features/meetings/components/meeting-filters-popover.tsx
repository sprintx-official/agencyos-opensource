import { useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Popover } from '@/shared/components/popover/popover'
import type { ClientOption } from '../types'
import type { MeetingFilters } from './meeting-filter-state'
import type { MeetingProjectOption } from './meeting-entity-options'
import { MeetingFilterBar } from './meeting-filter-bar'

interface MeetingFiltersPopoverProps {
  filters: MeetingFilters
  clients: ClientOption[]
  projects: MeetingProjectOption[]
  showClient: boolean
  searchActive: boolean
  onChange: (filters: MeetingFilters) => void
  onClear: () => void
}

export function MeetingFiltersPopover(props: MeetingFiltersPopoverProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const { participantId: _participantId, ...rest } = props.filters
  const count = Object.values(rest).filter(Boolean).length

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label="Filters"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-sm font-medium text-ink transition-colors hover:bg-warm"
      >
        <SlidersHorizontal className="size-3.5" />
        Filters
        {count > 0 && (
          <span className="rounded-full bg-ink px-1.5 text-[10px] font-semibold leading-4 text-surface">
            {count}
          </span>
        )}
      </button>
      <Popover anchorRef={ref} open={open} onClose={() => setOpen(false)} align="end">
        <MeetingFilterBar {...props} />
      </Popover>
    </>
  )
}
