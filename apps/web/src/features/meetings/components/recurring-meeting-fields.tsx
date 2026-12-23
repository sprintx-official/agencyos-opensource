import { BD_ROLES, type TeamInfo } from '@agencyos/types'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { MultiSelectPopover } from '@/shared/components/multi-select-popover'
import { inputClass, labelClass } from '@/shared/lib/constants'
import type { UserOption } from '../types'
import { scheduleDayLabels, type NewMeetingRecurrence } from './meeting-schedule-values'

const eligibleRoles = ['OWNER', 'HR', ...BD_ROLES, 'BUILDER']

function participantIssue(user?: UserOption): string | undefined {
  if (!user) return 'Account unavailable'
  if (user.status && user.status !== 'ACTIVE') return 'Inactive account'
  if (!eligibleRoles.includes(user.role)) return 'Role is ineligible'
}

export function RecurringMeetingFields({
  value,
  workingDays,
  teams,
  users,
  participantUserIds,
  onChange,
  onParticipantsChange,
}: {
  value: NewMeetingRecurrence
  workingDays: number[]
  teams: TeamInfo[]
  users: UserOption[]
  participantUserIds: string[]
  onChange: (value: NewMeetingRecurrence) => void
  onParticipantsChange: (ids: string[]) => void
}) {
  const usersById = new Map(users.map((user) => [user.id, user]))
  const invitees = new Map(
    participantUserIds.map((id) => [id, { name: '', teams: [] as string[] }]),
  )
  for (const team of teams) {
    if (!value.teamIds.includes(team.id)) continue
    for (const member of [team.teamLead, ...team.members]) {
      const invitee = invitees.get(member.id)
      const name = `${member.firstName} ${member.lastName}`.trim()
      invitees.set(member.id, {
        name,
        teams: [...new Set([...(invitee?.teams ?? []), team.name])],
      })
    }
  }

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className={labelClass}>Repeat on</legend>
        <div className="grid grid-cols-7 gap-1">
          {scheduleDayLabels.map((day, index) => {
            const selected = workingDays.includes(index)
            return (
              <button
                key={day}
                type="button"
                aria-pressed={selected}
                className={`h-9 rounded-lg border text-xs font-medium ${selected ? 'border-ink bg-ink text-surface' : 'border-border hover:bg-warm'}`}
                onClick={() =>
                  onChange({
                    ...value,
                    workingDays: selected
                      ? workingDays.filter((day) => day !== index)
                      : [...workingDays, index].sort((a, b) => a - b),
                  })
                }
              >
                {day}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className={labelClass}>Repeat through</span>
          <DateInput
            type="date"
            aria-label="Repeat through"
            value={value.endDate}
            onChange={(event) => onChange({ ...value, endDate: event.target.value })}
            className={inputClass}
          />
          <span className="mt-1 block text-xs text-muted">Leave blank for no end date.</span>
        </label>
        <label>
          <span className={labelClass}>Time zone</span>
          <input
            className={inputClass}
            value={value.timezone}
            onChange={(event) => onChange({ ...value, timezone: event.target.value })}
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className={labelClass}>Teams</p>
          <MultiSelectPopover
            options={teams.map((team) => ({ value: team.id, label: team.name }))}
            selectedValues={value.teamIds}
            onChange={(teamIds) => onChange({ ...value, teamIds })}
            placeholder="Select teams"
            searchable
          />
        </div>
        <div>
          <p className={labelClass}>Members</p>
          <MultiSelectPopover
            options={users
              .filter((user) => !participantIssue(user) || participantUserIds.includes(user.id))
              .map((user) => ({
                value: user.id,
                label: `${user.firstName} ${user.lastName}`.trim(),
              }))}
            selectedValues={participantUserIds}
            onChange={onParticipantsChange}
            placeholder="Select members"
            searchable
          />
        </div>
      </div>

      {invitees.size > 0 && (
        <div className="space-y-1 text-xs text-muted">
          <p className="font-medium text-ink">Invited to every meeting</p>
          <ul className="max-h-28 space-y-1 overflow-y-auto">
            {[...invitees].map(([id, invitee]) => {
              const user = usersById.get(id)
              const name = user ? `${user.firstName} ${user.lastName}`.trim() : invitee.name
              const issue = participantIssue(user)
              return (
                <li key={id}>
                  {name || 'Unknown member'}
                  {invitee.teams.length > 0 && ` · ${invitee.teams.join(', ')}`}
                  {issue && <span className="text-tag-red-text"> · {issue}</span>}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <label className="block">
        <span className={labelClass}>Session label (optional)</span>
        <input
          className={inputClass}
          value={value.sessionLabel}
          onChange={(event) => onChange({ ...value, sessionLabel: event.target.value })}
          maxLength={80}
        />
      </label>

      <label className="block">
        <span className={labelClass}>Agenda (optional)</span>
        <textarea
          className={`${inputClass} min-h-20`}
          value={value.agendaText}
          onChange={(event) => onChange({ ...value, agendaText: event.target.value })}
          maxLength={2000}
        />
      </label>
    </div>
  )
}
