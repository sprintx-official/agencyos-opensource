import { Coffee } from 'lucide-react'
import type { DutyControl } from '../hooks/use-duty-control'
import { DUTY_STATUS, dutyCaption, hm } from '../lib/duty-helpers'
import { LateBadge } from './late-badge'
import { WorkStatusSummary } from '@/features/work-status/components/work-status-summary'

type Orientation = 'stack' | 'split'
type Density = 'regular' | 'compact'

function primaryAction(control: DutyControl) {
  switch (control.state) {
    case 'OUT':
      return {
        label: 'Check in',
        onClick: control.requestCheckIn,
        cls: 'bg-accent text-surface hover:bg-ink',
      }
    case 'DUTY':
      return {
        label: 'Check out',
        onClick: control.requestCheckout,
        cls: 'border border-border bg-transparent text-ink hover:bg-warm',
      }
    case 'BREAK':
      return {
        label: 'Back',
        onClick: control.requestBack,
        cls: 'bg-accent text-surface hover:bg-ink',
      }
    default:
      return null
  }
}

function StatusBadge({
  control,
  density = 'regular',
}: {
  control: DutyControl
  density?: Density
}) {
  const { state, record } = control
  const meta = DUTY_STATUS[state]
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full font-medium ${density === 'compact' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'} ${meta.pill}`}
    >
      <span className="h-1.5 w-1.5 flex-none rounded-full bg-current" />
      {meta.label}
      {(state === 'DUTY' || state === 'BREAK') && record && (
        <LateBadge record={record} variant="dot" />
      )}
    </span>
  )
}

function Detail({ control, density = 'regular' }: { control: DutyControl; density?: Density }) {
  const { state, record } = control
  const caption = dutyCaption(state, record)
  const showSplit =
    state === 'CLOSED' && record && (record.totals.officeMs > 0 || record.totals.remoteMs > 0)

  if (!caption && !showSplit) return null

  return (
    <div className={`${density === 'compact' ? 'text-[10px]' : 'text-[11px]'} text-muted`}>
      {caption && <p className="truncate">{caption}</p>}
      {showSplit && record && (
        <div className={`${density === 'compact' ? 'mt-1.5' : 'mt-2'} flex gap-1.5`}>
          {record.totals.officeMs > 0 && (
            <span className="inline-flex items-center rounded-full bg-tag-blue px-2 py-0.5 font-medium text-tag-blue-text whitespace-nowrap">
              {hm(record.totals.officeMs)} office
            </span>
          )}
          {record.totals.remoteMs > 0 && (
            <span className="inline-flex items-center rounded-full bg-tag-purple px-2 py-0.5 font-medium text-tag-purple-text whitespace-nowrap">
              {hm(record.totals.remoteMs)} remote
            </span>
          )}
        </div>
      )}
    </div>
  )
}

function BrbButton({ control, className }: { control: DutyControl; className: string }) {
  return (
    <button
      type="button"
      disabled={control.pending}
      onClick={control.startBreakNow}
      aria-label="Take a break"
      title="Take a break"
      className={`inline-flex flex-none cursor-pointer items-center justify-center rounded-full bg-tag-amber text-tag-amber-text transition hover:brightness-95 disabled:opacity-50 ${className}`}
    >
      <Coffee className="h-4 w-4" />
    </button>
  )
}

function PrimaryButton({ control, className }: { control: DutyControl; className: string }) {
  const primary = primaryAction(control)
  if (!primary) return null
  return (
    <button
      type="button"
      disabled={control.pending}
      onClick={primary.onClick}
      className={`inline-flex cursor-pointer items-center justify-center rounded-full text-xs font-medium transition disabled:opacity-50 ${primary.cls} ${className}`}
    >
      {primary.label}
    </button>
  )
}

export function DutyBody({
  control,
  orientation,
  density = 'regular',
}: {
  control: DutyControl
  orientation: Orientation
  density?: Density
}) {
  if (orientation === 'split') {
    return (
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <StatusBadge control={control} />
          <Detail control={control} />
        </div>
        <div className="flex flex-none items-center gap-1.5">
          {control.state === 'DUTY' && <BrbButton control={control} className="h-9 w-9" />}
          <PrimaryButton control={control} className="h-9 px-3" />
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <StatusBadge control={control} density={density} />
        {control.state === 'DUTY' && <BrbButton control={control} className="h-8 w-8" />}
      </div>
      <div className={density === 'compact' ? 'mt-1.5' : 'mt-2'}>
        <Detail control={control} density={density} />
      </div>
      <PrimaryButton
        control={control}
        className={`${density === 'compact' ? 'mt-1.5 h-7' : 'mt-2 h-8'} w-full`}
      />
      <WorkStatusSummary compact={density === 'compact'} />
    </div>
  )
}
