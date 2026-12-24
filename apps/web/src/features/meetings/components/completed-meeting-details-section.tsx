import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { updateMeeting } from '../api'
import { useMeetingClients, useMeetingProjects } from '../hooks/use-meeting-lookups'
import { CreatableSelect } from '@/shared/components/creatable-select'
import { SelectMenu } from '@/shared/components/select-menu'
import { inputClass, labelClass } from '@/shared/lib/constants'
import type { MeetingInfo } from '../types'
import {
  meetingTypeLabels,
  meetingTypeOptions,
  platformLabels,
  platformOptions,
  formatDate,
  formatDuration,
  formatTimeRange,
} from '../types'
import {
  getMeetingClientOptions,
  getMeetingClientPatch,
  getMeetingProjectOptions,
  getMeetingProjectPatch,
} from './meeting-entity-options'
import {
  getMeetingFormTimeValidationError,
  toMeetingFormPayload,
  type MeetingFormValues,
} from './meeting-form-values'

interface CompletedMeetingDetailsSectionProps {
  meeting: MeetingInfo
  canManage: boolean
  initialEditing?: boolean
  onSaved: () => void
}

function toLocalValue(value: string) {
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function getInitialForm(meeting: MeetingInfo): MeetingFormValues {
  return {
    title: meeting.title,
    startTime: toLocalValue(meeting.startTime),
    endTime: toLocalValue(meeting.endTime),
    platform: meeting.platform,
    meetingType: meeting.meetingType,
    meetingLink: meeting.meetingLink || '',
    accountId: meeting.accountId || '',
    projectId: meeting.projectId || '',
  }
}

export function CompletedMeetingDetailsSection({
  meeting,
  canManage,
  initialEditing = false,
  onSaved,
}: CompletedMeetingDetailsSectionProps) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(initialEditing)
  const [form, setForm] = useState(() => getInitialForm(meeting))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm(getInitialForm(meeting))
  }, [meeting])

  const { data: clients = [] } = useMeetingClients(editing)
  const { data: projects = [] } = useMeetingProjects(editing)

  const clientOptions = useMemo(() => getMeetingClientOptions(clients, meeting), [clients, meeting])
  const visibleProjects = useMemo(
    () =>
      form.accountId
        ? projects.filter(
            (project) =>
              !project.accountId ||
              project.accountId === form.accountId ||
              project.id === form.projectId,
          )
        : projects,
    [form.accountId, form.projectId, projects],
  )
  const projectOptions = useMemo(
    () => getMeetingProjectOptions(visibleProjects, meeting),
    [meeting, visibleProjects],
  )

  function set(field: keyof MeetingFormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function handleClientChange(accountId: string) {
    const patch = getMeetingClientPatch(accountId, form.projectId, projects)
    setForm((current) => ({ ...current, ...patch }))
  }

  function handleProjectChange(projectId: string) {
    const patch = getMeetingProjectPatch(projectId, projects)
    setForm((current) => ({ ...current, ...patch }))
  }

  function cancel() {
    setForm(getInitialForm(meeting))
    setEditing(false)
  }

  async function save() {
    if (!form.title.trim()) {
      toast.error('Title is required')
      return
    }
    const timeError = getMeetingFormTimeValidationError(form)
    if (timeError) {
      toast.error(timeError)
      return
    }
    setSaving(true)
    try {
      await updateMeeting(meeting.id, toMeetingFormPayload(form))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['meetings', meeting.id] }),
        queryClient.invalidateQueries({ queryKey: ['meetings'] }),
      ])
      toast.success('Meeting details updated')
      setEditing(false)
      onSaved()
    } catch (error: unknown) {
      toast.error(extractErrorMessage(error, 'Failed to update meeting details'))
    } finally {
      setSaving(false)
    }
  }

  if (editing && canManage) {
    return (
      <section className="rounded-xl border border-border bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Meeting details</h2>
          <div className="flex items-center gap-2">
            <button type="button" onClick={cancel} className="text-xs text-muted hover:text-ink">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </div>
        <div>
          <label className={labelClass}>Title</label>
          <input
            value={form.title}
            onChange={(event) => set('title', event.target.value)}
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Start time</label>
            <DateInput
              type="datetime-local"
              value={form.startTime}
              onChange={(event) => set('startTime', event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>End time</label>
            <DateInput
              type="datetime-local"
              value={form.endTime}
              onChange={(event) => set('endTime', event.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          <div>
            <label className={labelClass}>Meeting type</label>
            <SelectMenu
              value={form.meetingType}
              onChange={(value) => set('meetingType', value)}
              options={meetingTypeOptions}
              ariaLabel="Meeting type"
              className="w-full"
            />
          </div>
        </div>
        <div>
          <label className={labelClass}>Meeting link</label>
          <input
            type="url"
            value={form.meetingLink}
            onChange={(event) => set('meetingLink', event.target.value)}
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Client</label>
            <CreatableSelect
              options={clientOptions}
              value={form.accountId}
              onChange={handleClientChange}
              placeholder="No client"
            />
          </div>
          <div>
            <label className={labelClass}>Project</label>
            <CreatableSelect
              options={projectOptions}
              value={form.projectId}
              onChange={handleProjectChange}
              placeholder="No project"
            />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="group rounded-xl border border-border bg-white p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1
            className="text-2xl leading-tight text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {meeting.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span>{formatDate(meeting.startTime)}</span>
            <span className="text-border">·</span>
            <span>{formatTimeRange(meeting.startTime, meeting.endTime)}</span>
            <span className="text-border">·</span>
            <span>{formatDuration(meeting.startTime, meeting.endTime)}</span>
          </div>
        </div>
        {canManage && (
          <button
            data-manage="meetings"
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Edit meeting details"
            className="shrink-0 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted opacity-0 transition-opacity hover:bg-warm hover:text-ink group-hover:opacity-100 focus:opacity-100 focus-visible:opacity-100"
          >
            Edit
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-warm px-2 py-0.5 text-[10px] font-medium text-muted">
          {platformLabels[meeting.platform] || meeting.platform}
        </span>
        <span className="rounded-full bg-tag-amber px-2 py-0.5 text-[10px] font-medium text-tag-amber-text">
          {meetingTypeLabels[meeting.meetingType] || meeting.meetingType}
        </span>
        {meeting.account && (
          <span className="rounded-full bg-tag-blue px-2 py-0.5 text-[10px] font-medium text-tag-blue-text">
            {meeting.account.name}
          </span>
        )}
        {meeting.project && (
          <span className="rounded-full bg-tag-purple px-2 py-0.5 text-[10px] font-medium text-tag-purple-text">
            {meeting.project.name}
          </span>
        )}
      </div>
    </section>
  )
}
