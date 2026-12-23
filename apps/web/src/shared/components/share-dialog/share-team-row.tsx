import { useId, useState, type ReactNode } from 'react'
import { CaretIcon } from './share-dialog-icons'
import { ShareToggle } from './share-dialog-row'

interface ShareTeamRowProps {
  name: string
  badge?: string
  count?: number
  checked: boolean
  disabled?: boolean
  onToggle: () => void
  children: ReactNode
}

export function ShareTeamRow({
  name,
  badge = 'Project members',
  count,
  checked,
  disabled,
  onToggle,
  children,
}: ShareTeamRowProps) {
  const [expanded, setExpanded] = useState(false)
  const panelId = useId()
  const canExpand = !!count

  return (
    <div>
      <div className="flex h-10 items-center gap-2 rounded-lg px-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          disabled={!canExpand}
          aria-expanded={expanded}
          aria-controls={panelId}
          aria-label={`${expanded ? 'Hide' : 'Show'} ${name} members`}
          className="-ml-1 flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md py-1 pl-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:cursor-default"
        >
          <span
            className={`shrink-0 transition-transform duration-200 ${expanded ? 'rotate-90' : ''} ${canExpand ? 'text-muted' : 'text-muted/30'}`}
          >
            <CaretIcon />
          </span>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-tag-amber text-[11px] font-semibold text-tag-amber-text">
            {name.trim().charAt(0).toUpperCase() || 'P'}
          </span>
          <span className="truncate text-sm font-medium text-ink">{name}</span>
          <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs font-medium leading-none text-muted">
            {badge}
            {count ? ` · ${count}` : ''}
          </span>
        </button>
        <ShareToggle
          checked={checked}
          locked={disabled}
          lockedReason={count === 0 ? 'This project has no members' : undefined}
          label={checked ? `Unshare with ${name}` : `Share with ${name}`}
          onClick={onToggle}
        />
      </div>
      <div
        id={panelId}
        className={`grid transition-[grid-template-rows] duration-200 ${expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="overflow-hidden" inert={!expanded}>
          <div className="mt-1 rounded-lg bg-black/[0.03] p-1">{children}</div>
        </div>
      </div>
    </div>
  )
}
