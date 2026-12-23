import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import { Popover } from '@/shared/components/popover'
import { useProject } from '../../api/projects'
import {
  GAP_PX,
  countdownLabel,
  fitCount,
  selectDeadlineChips,
  urgencyClass,
  type DeadlineChip,
} from './project-deadline-chips.logic'

interface Props {
  projectId: string
  onOpenDeliverables: () => void
}

function msLeft(chip: DeadlineChip): number {
  return chip.deadlineMs - Date.now()
}

function Chip({ chip, onClick }: { chip: DeadlineChip; onClick?: () => void }) {
  const remaining = msLeft(chip)

  return (
    <button
      type="button"
      tabIndex={onClick ? undefined : -1}
      onClick={onClick}
      title={`${chip.name} — internal deadline`}
      className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full border border-border bg-warm/60 px-2 py-0.5 text-[11px] transition-colors hover:bg-warm ${urgencyClass(remaining)}`}
    >
      <span className="max-w-[9rem] truncate">{chip.name}</span>
      <span className="text-muted">·</span>
      <span>{countdownLabel(remaining)}</span>
    </button>
  )
}

function OverflowBadge({
  count,
  onClick,
  buttonRef,
}: {
  count: number
  onClick?: () => void
  buttonRef?: Ref<HTMLButtonElement>
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      tabIndex={onClick ? undefined : -1}
      onClick={onClick}
      aria-haspopup="dialog"
      title={`${count} more in progress`}
      className="inline-flex items-center shrink-0 whitespace-nowrap rounded-full border border-border bg-warm/60 px-2 py-0.5 text-[11px] text-muted transition-colors hover:bg-warm"
    >
      +{count}
    </button>
  )
}

export function ProjectDeadlineChips({ projectId, onOpenDeliverables }: Props) {
  const [, setTick] = useState(0)
  const [visibleCount, setVisibleCount] = useState<number | null>(null)
  const [overflowOpen, setOverflowOpen] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const badgeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60_000)
    return () => clearInterval(id)
  }, [])

  const { data: project } = useProject(projectId)

  const chips = useMemo(
    () => selectDeadlineChips(project?.deliverables ?? []),
    [project?.deliverables],
  )

  // Every chip is rendered off-screen so its natural width can be measured even
  // when it is not shown; otherwise the ones that do not fit could never be sized.
  useLayoutEffect(() => {
    const row = rowRef.current
    const ghost = ghostRef.current
    if (!row || !ghost || chips.length === 0) {
      setVisibleCount(chips.length)
      return
    }

    const compute = () => {
      const widths = Array.from(ghost.children).map((el) => el.getBoundingClientRect().width)
      const badgeWidth = widths.pop() ?? 0
      setVisibleCount(fitCount(widths, row.clientWidth, badgeWidth))
    }

    compute()
    const observer = new ResizeObserver(compute)
    observer.observe(row)
    return () => observer.disconnect()
  }, [chips])

  if (chips.length === 0) return null

  const shown = visibleCount ?? chips.length
  const hidden = chips.length - shown

  return (
    <div
      ref={rowRef}
      style={{ gap: GAP_PX }}
      className="hidden md:flex items-center flex-1 min-w-0 overflow-hidden"
    >
      {chips.slice(0, shown).map((chip) => (
        <Chip key={chip.id} chip={chip} onClick={onOpenDeliverables} />
      ))}
      {hidden > 0 && (
        <OverflowBadge
          count={hidden}
          buttonRef={badgeRef}
          onClick={() => setOverflowOpen((v) => !v)}
        />
      )}

      <Popover
        key={hidden > 0 ? 'anchored' : 'idle'}
        anchorRef={badgeRef}
        open={overflowOpen && hidden > 0}
        onClose={() => setOverflowOpen(false)}
        align="end"
      >
        <div className="w-72 rounded-lg border border-border bg-white shadow-lg py-1">
          <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wider font-semibold text-muted">
            In progress ({chips.length})
          </div>
          {chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                setOverflowOpen(false)
                onOpenDeliverables()
              }}
              className="w-full flex items-center justify-between gap-3 px-3 py-1.5 text-left hover:bg-warm transition-colors"
            >
              <span className="flex-1 min-w-0 truncate text-[12px] text-ink">{chip.name}</span>
              <span className={`shrink-0 text-[11px] ${urgencyClass(msLeft(chip))}`}>
                {countdownLabel(msLeft(chip))}
              </span>
            </button>
          ))}
        </div>
      </Popover>

      <div
        ref={ghostRef}
        aria-hidden="true"
        style={{ gap: GAP_PX }}
        className="fixed -left-[9999px] top-0 flex items-center invisible pointer-events-none"
      >
        {chips.map((chip) => (
          <Chip key={chip.id} chip={chip} />
        ))}
        <OverflowBadge count={chips.length} />
      </div>
    </div>
  )
}
