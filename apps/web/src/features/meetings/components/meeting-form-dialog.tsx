import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState, useEffect, useMemo } from 'react'
import { X } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import {
  createMeeting,
  createMeetingSchedule,
  invalidateMeetingScheduleSaveQueries,
  updateMeeting,
} from '../api'
import { useAuthStore } from '@/shared/lib/auth'
import { useTeamsQuery } from '@/features/teams/hooks/use-teams-query'
import { canCreateManualMeeting, canCreateMeetingSchedule } from './meeting-permissions'
import { RecurringMeetingFields } from './recurring-meeting-fields'
import {
  buildMeetingSchedulePayload,
  getInitialMeetingRecurrence,
  getMeetingRepeatDays,
  getMeetingScheduleValidationError,
  getRepeatingMeetingValues,
  type MeetingSchedulePayload,
} from './meeting-schedule-values'
import {
  useMeetingClients,
  useMeetingContacts,
  useMeetingProjects,
  useMeetingUsers,
} from '../hooks/use-meeting-lookups'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { Modal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import {
  platformOptions,
  meetingTypeOptions,
  toLocalDatetimeValue,
  type MeetingInfo,
  type MeetingType,
} from '../types'
import { getMeetingFormTimeValidationError, toMeetingFormPayload } from './meeting-form-values'
import {
  getMeetingClientOptions,
  getMeetingClientPatch,
  getMeetingProjectOptions,
  getMeetingProjectPatch,
} from './meeting-entity-options'
import { OneOffMeetingFields } from './one-off-meeting-fields'
import {
  clearParticipantsForPreviousClient,
  replaceInternalMeetingParticipants,
  dedupeMeetingParticipants,
  meetingAttendeesToDrafts,
  toMeetingAttendeeInputs,
  type MeetingParticipantDraft,
} from './meeting-participant-values'
import { usePolicy } from '@/shared/hooks/use-policy'

interface MeetingFormDialogProps {
  open: boolean
  onClose: () => void
  meeting?: MeetingInfo
  defaultStartTime?: string
  defaultEndTime?: string
  defaultProjectId?: string
  defaultAccountId?: string
  defaultAttendees?: { userId: string; name: string }[]
}

const defaultForm = {
  title: '',
  startTime: '',
  endTime: '',
  platform: 'AGENCYOS',
  meetingType: '' as MeetingType | '',
  meetingLink: '',
  accountId: '',
  projectId: '',
}

export function MeetingFormDialog({
  open,
  onClose,
  meeting,
  defaultStartTime,
  defaultEndTime,
  defaultProjectId,
  defaultAccountId,
  defaultAttendees,
}: MeetingFormDialogProps) {
  const isEdit = !!meeting
  const rules = usePolicy()
  const queryClient = useQueryClient()
  const role = useAuthStore((state) => state.user?.role)
  const canRepeat =
    !isEdit && !defaultAccountId && !defaultProjectId && canCreateMeetingSchedule({ role })
  const canCreateOneOff = canCreateManualMeeting({ role })
  const [repeat, setRepeat] = useState(false)
  const [recurrence, setRecurrence] = useState(() => getInitialMeetingRecurrence(rules))
  const isRepeating = canRepeat && (repeat || !canCreateOneOff)
  const { data: teams = [] } = useTeamsQuery(open && isRepeating)
  const [form, setForm] = useState(defaultForm)
  const [participants, setParticipants] = useState<MeetingParticipantDraft[]>([])

  useEffect(() => {
    if (open) {
      if (isEdit && meeting) {
        setForm({
          title: meeting.title,
          startTime: toLocalDatetimeValue(meeting.startTime),
          endTime: toLocalDatetimeValue(meeting.endTime),
          platform: meeting.platform,
          meetingType: meeting.meetingType,
          meetingLink: meeting.meetingLink || '',
          accountId: meeting.accountId || '',
          projectId: meeting.projectId || '',
        })
        setParticipants(meetingAttendeesToDrafts(meeting.attendees ?? [], meeting.accountId ?? ''))
      } else {
        setRepeat(false)
        setRecurrence(getInitialMeetingRecurrence(rules))
        setForm({
          ...defaultForm,
          startTime: defaultStartTime ? toLocalDatetimeValue(defaultStartTime) : '',
          endTime: defaultEndTime ? toLocalDatetimeValue(defaultEndTime) : '',
          projectId: defaultProjectId ?? '',
          accountId: defaultAccountId ?? '',
        })
        setParticipants([])
      }
    }
  }, [
    open,
    meeting,
    isEdit,
    defaultStartTime,
    defaultEndTime,
    defaultProjectId,
    defaultAccountId,
    rules,
  ])
  const { data: clients = [] } = useMeetingClients(open)
  const { data: projects = [] } = useMeetingProjects(open)
  const { data: users = [] } = useMeetingUsers(open)
  useEffect(() => {
    if (!open || isEdit || !defaultAttendees?.length) return
    setParticipants((current) => {
      if (current.length > 0) return current
      return dedupeMeetingParticipants(
        defaultAttendees.map(
          ({ userId, name }): MeetingParticipantDraft => ({ kind: 'user', userId, name }),
        ),
      )
    })
  }, [open, isEdit, defaultAttendees])
  const { data: contacts = [] } = useMeetingContacts(form.accountId, open)

  const visibleProjects = useMemo(() => {
    if (!form.accountId) return projects
    return projects.filter(
      (project) =>
        !project.accountId || project.accountId === form.accountId || project.id === form.projectId,
    )
  }, [form.accountId, form.projectId, projects])
  const projectContext = form.projectId === meeting?.projectId ? meeting : null
  const clientOptions = useMemo(() => getMeetingClientOptions(clients, meeting), [clients, meeting])
  const projectOptions = useMemo(
    () => getMeetingProjectOptions(visibleProjects, projectContext),
    [projectContext, visibleProjects],
  )
  const meetingType = form.meetingType || (isRepeating ? 'TEAM_MEETING' : 'CLIENT_CALL')
  const saveMutation = useMutation({
    mutationFn: async (schedulePayload?: MeetingSchedulePayload) => {
      if (schedulePayload) return createMeetingSchedule(schedulePayload)
      const payload = toMeetingFormPayload({
        ...form,
        meetingType,
        attendees: toMeetingAttendeeInputs(participants),
      })
      if (meeting) await updateMeeting(meeting.id, payload)
      else await createMeeting(payload)
    },
    onSuccess: (schedule) => {
      if (schedule) {
        invalidateMeetingScheduleSaveQueries(queryClient, schedule)
      } else {
        queryClient.invalidateQueries({ queryKey: ['meetings'] })
        queryClient.invalidateQueries({ queryKey: ['calendar-timeline'] })
        if (!isEdit) queryClient.invalidateQueries({ queryKey: ['account-workspace', 'meetings'] })
      }
      toast.success(
        schedule ? 'Meeting series created' : isEdit ? 'Meeting updated' : 'Meeting created',
      )
      onClose()
    },
    onError: (err: unknown) =>
      toast.error(
        extractErrorMessage(err, isEdit ? 'Failed to update meeting' : 'Failed to create meeting'),
      ),
  })

  const participantUserIds = participants.flatMap((item) =>
    item.kind === 'user' ? [item.userId] : [],
  )
  const isPending = saveMutation.isPending
  const submitLabel = isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Meeting'

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (isPending || (!isEdit && !isRepeating && !canCreateOneOff)) return
    if (!form.title.trim()) return toast.error('Title is required')
    const timeValidationError = getMeetingFormTimeValidationError(form, isRepeating)
    if (timeValidationError) return toast.error(timeValidationError)
    if (isRepeating) {
      const values = getRepeatingMeetingValues(
        { ...form, meetingType },
        recurrence,
        participantUserIds,
      )
      const error = getMeetingScheduleValidationError(values)
      if (error) return toast.error(error)
      saveMutation.mutate(buildMeetingSchedulePayload(values))
    } else {
      saveMutation.mutate(undefined)
    }
  }

  function set<K extends keyof typeof form>(field: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function handleClientChange(accountId: string) {
    const patch = getMeetingClientPatch(accountId, form.projectId, projects)
    setForm((prev) => ({
      ...prev,
      ...patch,
    }))
    setParticipants((current) => clearParticipantsForPreviousClient(current, accountId))
  }

  function handleProjectChange(projectId: string) {
    const patch = getMeetingProjectPatch(projectId, projects)
    setForm((prev) => ({
      ...prev,
      ...patch,
    }))
    if (patch.accountId && patch.accountId !== form.accountId) {
      setParticipants((current) =>
        clearParticipantsForPreviousClient(current, patch.accountId ?? ''),
      )
    }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col modal-panel mx-4 sm:mx-0">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <h2
            className="text-2xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {isEdit ? 'Edit Meeting' : 'Add Meeting'}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="text-muted hover:text-ink transition-colors p-1.5 hover:bg-warm rounded-lg"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 px-6 py-5">
          <form id="meeting-form" onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className={labelClass}>Title</label>
              <input
                type="text"
                placeholder="e.g. Q2 Kickoff Call"
                aria-label="Title"
                value={form.title}
                onChange={(e) => set('title', e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Start Time</label>
                <DateInput
                  type="datetime-local"
                  aria-label="Start time"
                  value={form.startTime}
                  onChange={(e) => set('startTime', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>End Time</label>
                <DateInput
                  type="datetime-local"
                  aria-label="End time"
                  value={form.endTime}
                  onChange={(e) => set('endTime', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            {canRepeat && (
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={isRepeating}
                  disabled={!canCreateOneOff}
                  onChange={(event) => setRepeat(event.target.checked)}
                />
                Repeat
              </label>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!isRepeating && (
                <div>
                  <label className={labelClass}>Platform</label>
                  <SelectMenu
                    value={form.platform}
                    onChange={(value) => set('platform', value)}
                    options={platformOptions}
                    ariaLabel="Platform"
                    className="w-full"
                  />
                </div>
              )}
              <div>
                <label className={labelClass}>Meeting Type</label>
                <SelectMenu
                  value={meetingType}
                  onChange={(value) => set('meetingType', value as MeetingType)}
                  options={meetingTypeOptions}
                  ariaLabel="Meeting type"
                  className="w-full"
                />
              </div>
            </div>

            {isRepeating ? (
              <>
                <RecurringMeetingFields
                  value={recurrence}
                  workingDays={getMeetingRepeatDays(recurrence, form.startTime)}
                  teams={teams}
                  users={users}
                  participantUserIds={participantUserIds}
                  onChange={setRecurrence}
                  onParticipantsChange={(ids) =>
                    setParticipants((current) =>
                      replaceInternalMeetingParticipants(current, ids, users),
                    )
                  }
                />
                <p className="text-xs text-muted">
                  Recurring meetings use an AgencyOS huddle and internal participants.
                </p>
              </>
            ) : (
              <OneOffMeetingFields
                form={form}
                clientOptions={clientOptions}
                projectOptions={projectOptions}
                users={users}
                contacts={contacts}
                participants={participants}
                onMeetingLinkChange={(value) => set('meetingLink', value)}
                onClientChange={handleClientChange}
                onProjectChange={handleProjectChange}
                onParticipantsChange={setParticipants}
              />
            )}
            <p className="text-xs text-muted">
              In-app reminder {rules.meetingReminderMinutes} minutes before the meeting for the
              organizer and internal attendees.
            </p>
          </form>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-surface/80 backdrop-blur-sm rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted hover:text-ink px-4 py-2.5 rounded-lg hover:bg-warm transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="meeting-form"
            disabled={isPending || (!isEdit && !isRepeating && !canCreateOneOff)}
            className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}
