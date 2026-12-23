import { SelectMenu } from '@/shared/components/select-menu'
import { BENCH_REASONS } from '../bench-reasons'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import type {
  BenchReason,
  BulkBenchAction,
  BulkBenchPeriod,
  BulkBenchScope,
  TeamInfo,
  UserRole,
} from '@agencyos/types'
import { shiftBulkBenchAnchor } from '../bulk-bench-state'

const PERIOD_OPTIONS: Array<{ value: BulkBenchPeriod; label: string }> = [
  { value: 'WEEK', label: 'Week' },
  { value: 'MONTH', label: 'Month' },
]

const ACTION_LABELS: Record<BulkBenchAction, string> = {
  DECLARE_SELF: 'My bench',
  ADD: 'Add bench',
  APPROVE: 'Approve requests',
}

interface BulkBenchToolbarProps {
  actions: BulkBenchAction[]
  action: BulkBenchAction
  onActionChange: (action: BulkBenchAction) => void
  period: BulkBenchPeriod
  onPeriodChange: (period: BulkBenchPeriod) => void
  anchorDate: string
  onAnchorDateChange: (date: string) => void
  today: string
  teams: TeamInfo[]
  teamId: string
  onTeamChange: (teamId: string) => void
  scope: BulkBenchScope
  onScopeChange: (scope: BulkBenchScope) => void
  userId: string
  onUserChange: (userId: string) => void
  actorId: string
  actorRole: UserRole
  reason: BenchReason
  onReasonChange: (reason: BenchReason) => void
  note: string
  onNoteChange: (note: string) => void
  isLoading?: boolean
}

export function BulkBenchToolbar(props: BulkBenchToolbarProps) {
  const selectedTeam = props.teams.find((team) => team.id === props.teamId)
  const members = useMemo(() => {
    if (!selectedTeam) return []
    const unique = new Map(
      [selectedTeam.teamLead, ...selectedTeam.members].map((member) => [member.id, member]),
    )
    const people = [...unique.values()]
    const privileged = props.actorRole === 'OWNER' || props.actorRole === 'HR'
    return props.action === 'ADD' && !privileged
      ? people.filter((person) => person.id !== props.actorId)
      : people
  }, [props.action, props.actorId, props.actorRole, selectedTeam])
  const teamOptions = props.teams.map((team) => ({ value: team.id, label: team.name }))
  const memberOptions = members.map((member) => ({
    value: member.id,
    label: `${member.firstName} ${member.lastName}`,
  }))
  const needsTarget = props.action !== 'DECLARE_SELF'
  const needsReason = props.action !== 'APPROVE'
  const nextAnchor = shiftBulkBenchAnchor(props.anchorDate, props.period, 1)

  return (
    <div className="shrink-0 border-b border-border bg-surface">
      <div className="flex flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center">
        <div className="inline-flex w-fit gap-0.5 rounded-lg border border-border bg-white p-1">
          {props.actions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => props.onActionChange(item)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                props.action === item
                  ? 'bg-ink text-white'
                  : 'text-muted hover:bg-warm hover:text-ink'
              }`}
            >
              {ACTION_LABELS[item]}
            </button>
          ))}
        </div>

        {needsTarget && (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <SelectMenu
              value={props.teamId}
              options={teamOptions}
              onChange={props.onTeamChange}
              ariaLabel="Team"
              placeholder="Select a team…"
              searchable
              className="min-w-40"
            />

            <div className="inline-flex rounded-lg border border-border bg-white p-1">
              {(['TEAM', 'MEMBER'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => props.onScopeChange(item)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    props.scope === item ? 'bg-warm text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {item === 'TEAM' ? 'Whole team' : 'Member'}
                </button>
              ))}
            </div>

            {props.scope === 'MEMBER' && (
              <SelectMenu
                value={props.userId}
                options={memberOptions}
                onChange={props.onUserChange}
                ariaLabel="Member"
                placeholder="Select a member…"
                searchable
                className="min-w-44"
              />
            )}
          </div>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SelectMenu
            value={props.period}
            options={PERIOD_OPTIONS}
            onChange={props.onPeriodChange}
            ariaLabel="Period"
          />
          <div className="inline-flex h-9 overflow-hidden rounded-lg border border-border bg-white">
            <button
              type="button"
              aria-label={`Previous ${props.period.toLowerCase()}`}
              onClick={() =>
                props.onAnchorDateChange(shiftBulkBenchAnchor(props.anchorDate, props.period, -1))
              }
              className="grid w-9 place-items-center text-muted hover:bg-warm hover:text-ink"
            >
              <ChevronLeft size={15} />
            </button>
            <DateInput
              type="date"
              aria-label="Date in period"
              value={props.anchorDate}
              max={props.today}
              onChange={(event) => props.onAnchorDateChange(event.target.value)}
              className="w-36 border-x border-border px-2 text-xs text-ink outline-none"
            />
            <button
              type="button"
              aria-label={`Next ${props.period.toLowerCase()}`}
              disabled={nextAnchor > props.today}
              onClick={() => props.onAnchorDateChange(nextAnchor)}
              className="grid w-9 place-items-center text-muted hover:bg-warm hover:text-ink disabled:opacity-30"
            >
              <ChevronRight size={15} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => props.onAnchorDateChange(props.today)}
            className="h-9 rounded-lg border border-border bg-white px-3 text-xs font-medium text-muted hover:bg-warm hover:text-ink"
          >
            Current
          </button>
          {props.isLoading && <Loader2 size={15} className="animate-spin text-muted" />}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-border/70 px-4 py-2.5 sm:flex-row">
        {needsReason && (
          <SelectMenu
            value={props.reason}
            options={BENCH_REASONS}
            onChange={props.onReasonChange}
            ariaLabel="Reason"
            className="min-w-48"
          />
        )}
        <input
          aria-label={needsReason ? 'Bench note' : 'Approval note'}
          value={props.note}
          maxLength={1000}
          onChange={(event) => props.onNoteChange(event.target.value)}
          placeholder={needsReason ? 'Optional note for selected dates' : 'Optional approval note'}
          className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-white px-3 text-xs text-ink placeholder:text-muted"
        />
        <span className="self-center text-[10px] tabular-nums text-muted">
          {props.note.length}/1000
        </span>
      </div>
    </div>
  )
}
