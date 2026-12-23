import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, X } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import type { TeamInfo } from '@agencyos/types'
import { Modal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import { MultiSelectPopover } from '@/shared/components/multi-select-popover'
import { inputClass, labelClass } from '@/shared/lib/constants'
import {
  createMeetingSchedule,
  invalidateMeetingScheduleSaveQueries,
  updateMeetingSchedule,
} from '../api'
import {
  meetingTypeOptions,
  type MeetingScheduleInfo,
  type MeetingType,
  type UserOption,
} from '../types'
import {
  buildMeetingSchedulePayload,
  scheduleWorkingDays,
  getInitialMeetingScheduleValues,
  getMeetingScheduleValidationError,
  type MeetingScheduleFormValues,
} from './meeting-schedule-values'
import { usePolicy } from '@/shared/hooks/use-policy'

interface Props {
  open: boolean
  onClose: () => void
  heading?: string
  schedule?: MeetingScheduleInfo | null
  users: UserOption[]
  teams: TeamInfo[]
}

const weekdays = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
]

export function MeetingScheduleFormDialog({
  open,
  onClose,
  heading,
  schedule,
  users,
  teams,
}: Props) {
  const rules = usePolicy()
  const queryClient = useQueryClient()
  const [form, setForm] = useState<MeetingScheduleFormValues>(() =>
    getInitialMeetingScheduleValues(schedule, rules),
  )
  const isEdit = !!schedule

  useEffect(() => {
    if (open) setForm(getInitialMeetingScheduleValues(schedule, rules))
  }, [open, schedule, rules])

  const userOptions = useMemo(
    () => users.map((user) => ({ value: user.id, label: `${user.firstName} ${user.lastName}` })),
    [users],
  )
  const teamOptions = useMemo(
    () => teams.map((team) => ({ value: team.id, label: team.name })),
    [teams],
  )

  const mutation = useMutation({
    mutationFn: async (values: MeetingScheduleFormValues) => {
      const payload = buildMeetingSchedulePayload(values)
      if (schedule) return updateMeetingSchedule(schedule.id, payload)
      return createMeetingSchedule(payload)
    },
    onSuccess: (savedSchedule) => {
      invalidateMeetingScheduleSaveQueries(queryClient, savedSchedule)
      toast.success(isEdit ? 'Schedule updated' : 'Schedule created')
      onClose()
    },
    onError: (err: unknown) => {
      toast.error(extractErrorMessage(err, 'Failed to save schedule'))
    },
  })

  function set<K extends keyof MeetingScheduleFormValues>(
    field: K,
    value: MeetingScheduleFormValues[K],
  ) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const validationError = getMeetingScheduleValidationError(form)
    if (validationError) {
      toast.error(validationError)
      return
    }
    mutation.mutate(form)
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col modal-panel mx-4 sm:mx-0">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarClock className="w-5 h-5 text-muted shrink-0" />
            <h2
              className="text-2xl text-ink truncate"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {heading ?? (isEdit ? 'Edit Schedule' : 'Add Schedule')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink transition-colors p-1.5 hover:bg-warm rounded-lg"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5">
          <form id="meeting-schedule-form" onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Title</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                  className={inputClass}
                  placeholder="Daily team huddle"
                />
              </div>
              <div>
                <label className={labelClass}>Meeting Type</label>
                <SelectMenu
                  value={form.meetingType}
                  onChange={(value) => set('meetingType', value as MeetingType)}
                  options={meetingTypeOptions}
                  ariaLabel="Meeting type"
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Session Label</label>
                <input
                  type="text"
                  value={form.sessionLabel}
                  onChange={(e) => set('sessionLabel', e.target.value)}
                  className={inputClass}
                  placeholder="Opening"
                />
              </div>
              <div>
                <label className={labelClass}>Start Date</label>
                <DateInput
                  type="date"
                  value={form.startDate}
                  onChange={(e) => set('startDate', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>End Date</label>
                <DateInput
                  type="date"
                  value={form.endDate}
                  onChange={(e) => set('endDate', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Start Time</label>
                <input
                  type="time"
                  value={form.startTimeLocal}
                  onChange={(e) => set('startTimeLocal', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Duration</label>
                <input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  value={form.durationMinutes}
                  onChange={(e) => set('durationMinutes', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Timezone</label>
                <input
                  type="text"
                  value={form.timezone}
                  onChange={(e) => set('timezone', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Working Days</label>
              <div className="grid grid-cols-7 gap-1">
                {weekdays.map((day) => {
                  const selected = form.workingDays.includes(day.value)
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        const next = selected
                          ? form.workingDays.filter((value) => value !== day.value)
                          : [...form.workingDays, day.value]
                        set(
                          'workingDays',
                          next.sort((a, b) => a - b),
                        )
                      }}
                      className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                        selected
                          ? 'border-ink bg-ink text-surface'
                          : 'border-border text-muted hover:text-ink hover:bg-warm'
                      }`}
                      title={day.label}
                    >
                      {day.label}
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                onClick={() => set('workingDays', scheduleWorkingDays(rules))}
                className="mt-2 text-xs text-muted hover:text-ink transition-colors"
              >
                Working days
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Teams</label>
                <MultiSelectPopover
                  options={teamOptions}
                  selectedValues={form.teamIds}
                  onChange={(values) => set('teamIds', values)}
                  placeholder="Select teams"
                  triggerLabel={
                    form.teamIds.length ? `${form.teamIds.length} selected` : 'Select teams'
                  }
                  searchable
                />
              </div>
              <div>
                <label className={labelClass}>Members</label>
                <MultiSelectPopover
                  options={userOptions}
                  selectedValues={form.participantUserIds}
                  onChange={(values) => set('participantUserIds', values)}
                  placeholder="Select members"
                  triggerLabel={
                    form.participantUserIds.length
                      ? `${form.participantUserIds.length} selected`
                      : 'Select members'
                  }
                  searchable
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Agenda</label>
              <textarea
                value={form.agendaText}
                onChange={(e) => set('agendaText', e.target.value)}
                className={inputClass + ' min-h-24 resize-y'}
                placeholder="Daily report, blockers, next plan"
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => set('isActive', e.target.checked)}
                className="h-4 w-4 rounded border-border text-ink focus:ring-ink/20"
              />
              Active
            </label>
          </form>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-surface/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-border text-sm text-muted hover:text-ink hover:bg-white transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="meeting-schedule-form"
            disabled={mutation.isPending}
            className="px-4 py-2 rounded-lg bg-ink text-surface text-sm font-medium hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {mutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Schedule'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
