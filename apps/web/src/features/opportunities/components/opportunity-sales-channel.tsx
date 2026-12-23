import { useCallback, useRef, useState } from 'react'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { useSalesChannels } from '../hooks/use-sales-channels'
import type { OpportunityInfo, Platform } from '../types'

interface Props {
  opportunityPlatform: Platform | null
  salesChannel: OpportunityInfo['salesChannel']
  salesChannelId: string | null
  inline?: boolean
  onChange: (salesChannelId: string | null) => void
}

export function OpportunitySalesChannel({
  opportunityPlatform,
  salesChannel,
  salesChannelId,
  inline = false,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(
    ref,
    useCallback(() => setOpen(false), []),
  )

  const filterPlatform = showAll ? null : opportunityPlatform
  const { data: channels = [], isLoading } = useSalesChannels({ platform: filterPlatform })

  function handlePick(id: string | null) {
    setOpen(false)
    onChange(id)
  }

  const platformMismatch =
    salesChannel?.platform && opportunityPlatform && salesChannel.platform !== opportunityPlatform

  return (
    <div className={inline ? 'relative' : 'relative py-1.5'} ref={ref}>
      <div className={inline ? 'flex items-center' : 'flex items-center justify-between gap-2'}>
        {!inline && <span className="text-xs text-muted">Sales Channel</span>}
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1 text-xs font-medium text-ink hover:underline text-right truncate max-w-[180px]"
        >
          <span className="truncate">{salesChannel ? salesChannel.name : 'No sales channel'}</span>
          {platformMismatch && (
            <span className="text-[10px] text-muted font-normal">({salesChannel.platform})</span>
          )}
          <svg
            className="w-3 h-3 text-muted shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-10 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[240px] max-h-[260px] overflow-y-auto">
          {opportunityPlatform && (
            <div className="flex items-center justify-between px-3 py-1 border-b border-border/60">
              <span className="text-[10px] text-muted">
                {showAll ? 'All platforms' : `Filtered: ${opportunityPlatform}`}
              </span>
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="text-[10px] text-muted hover:text-ink underline-offset-2 hover:underline"
              >
                {showAll ? 'Filter by platform' : 'Show all'}
              </button>
            </div>
          )}
          <button
            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
              !salesChannelId ? 'font-semibold text-ink' : 'text-muted'
            }`}
            onClick={() => handlePick(null)}
          >
            No sales channel
          </button>
          {isLoading && <div className="px-3 py-1.5 text-xs text-muted">Loading…</div>}
          {!isLoading && channels.length === 0 && (
            <div className="px-3 py-1.5 text-xs text-muted">No matching channels</div>
          )}
          {channels.map((c) => (
            <button
              key={c.id}
              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
                c.id === salesChannelId ? 'font-semibold text-ink' : 'text-ink/80'
              }`}
              onClick={() => handlePick(c.id)}
            >
              <span>{c.name}</span>
              <span className="text-[10px] text-muted ml-1">· {c.platform}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
