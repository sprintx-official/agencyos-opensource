import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Repeat2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { useTeamsQuery } from '@/features/teams/hooks/use-teams-query'
import {
  createMeetingScheduleException,
  fetchMeetingSchedule,
  invalidateMeetingScheduleSaveQueries,
  meetingScheduleKeys,
  updateMeetingSchedule,
} from '../api'
import { useMeetingUsers } from '../hooks/use-meeting-lookups'
import { formatDate, type MeetingInfo, type MeetingScheduleInfo } from '../types'
import { canManageMeetingSchedule } from './meeting-permissions'
import { MeetingScheduleFormDialog } from './meeting-schedule-form-dialog'
import { summarizeMeetingRecurrence } from './meeting-schedule-values'
import { getMeetingDetailBackPath } from './meeting-video-navigation'

const actionClass = 'min-h-9 rounded-md px-2 text-sm font-medium hover:bg-warm disabled:opacity-50'

export function MeetingSeriesActions({
  meeting,
  source,
}: {
  meeting: MeetingInfo
  source: string | null
}) {
  const scheduleId = meeting.scheduleId!
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const authUser = useAuthStore((state) => state.user)
  const [editing, setEditing] = useState<MeetingScheduleInfo | null>(null)
  const [confirmation, setConfirmation] = useState<'skip' | 'end' | null>(null)
  const schedule = meeting.schedule
  const canManage = canManageMeetingSchedule({
    userId: authUser?.id,
    role: authUser?.role,
    createdById: schedule?.createdById ?? meeting.createdById,
  })
  const { data: users = [] } = useMeetingUsers(Boolean(editing))
  const { data: teams = [] } = useTeamsQuery(Boolean(editing))
  const occurrenceDate = meeting.scheduleOccurrenceDate
  const isUpcoming = !meeting.actualStartTime && new Date(meeting.startTime).getTime() > Date.now()
  const isActive = schedule?.isActive !== false
  const recurrenceSummary =
    Array.isArray(schedule?.workingDays) &&
    schedule.workingDays.length > 0 &&
    schedule.startTimeLocal &&
    schedule.timezone
      ? summarizeMeetingRecurrence({
          workingDays: schedule.workingDays,
          startTimeLocal: schedule.startTimeLocal,
          timezone: schedule.timezone,
          endDate: schedule.endDate ?? null,
        })
      : null

  const editMutation = useMutation({
    mutationFn: () =>
      queryClient.fetchQuery({
        queryKey: meetingScheduleKeys.detail(scheduleId),
        queryFn: () => fetchMeetingSchedule(scheduleId),
      }),
    onSuccess: setEditing,
    onError: (err: unknown) => toast.error(extractErrorMessage(err, 'Could not open the series')),
  })

  const changeMutation = useMutation({
    mutationFn: async (action: 'skip' | 'end') => {
      if (action === 'end') {
        await updateMeetingSchedule(scheduleId, { isActive: false })
      } else {
        if (!occurrenceDate) throw new Error('Meeting date is unavailable')
        await createMeetingScheduleException({
          scheduleId,
          date: occurrenceDate,
          reason: 'Meeting skipped',
        })
      }
    },
    onSuccess: (_, action) => {
      if (isUpcoming) navigate(getMeetingDetailBackPath(source))
      invalidateMeetingScheduleSaveQueries(queryClient)
      queryClient.invalidateQueries({ queryKey: ['meeting-schedule-exceptions'] })
      setConfirmation(null)
      toast.success(action === 'skip' ? 'Meeting skipped' : 'Series ended')
    },
    onError: (err: unknown) => toast.error(extractErrorMessage(err, 'Could not update the series')),
  })

  const confirmationTitle = confirmation === 'skip' ? 'Skip this meeting' : 'End series'
  const occurrenceLabel = occurrenceDate
    ? formatDate(`${occurrenceDate}T12:00:00`)
    : formatDate(meeting.startTime)

  return (
    <section
      aria-label="Recurring meeting"
      className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface/60 px-3 py-2"
    >
      <div className="flex items-center gap-2 text-sm text-muted">
        <Repeat2 className="size-4 shrink-0" aria-hidden="true" />
        <span>
          <span className="font-medium text-ink">
            {isActive ? 'Recurring meeting' : 'Series inactive'}
          </span>
          {recurrenceSummary && ` · ${recurrenceSummary}`}
        </span>
      </div>
      {canManage && (
        <div className="flex flex-wrap items-center gap-1">
          <button
            data-manage="meetings"
            type="button"
            className={actionClass}
            disabled={editMutation.isPending}
            onClick={() => editMutation.mutate()}
          >
            {editMutation.isPending ? 'Opening series…' : 'Edit series'}
          </button>
          {isActive && occurrenceDate && isUpcoming && (
            <button type="button" className={actionClass} onClick={() => setConfirmation('skip')}>
              Skip this meeting
            </button>
          )}
          {isActive && (
            <button
              type="button"
              className={`${actionClass} text-tag-red-text`}
              onClick={() => setConfirmation('end')}
            >
              End series
            </button>
          )}
        </div>
      )}
      {editing && (
        <MeetingScheduleFormDialog
          open
          heading="Edit meeting series"
          onClose={() => setEditing(null)}
          schedule={editing}
          users={users}
          teams={teams}
        />
      )}
      {confirmation && (
        <Modal open onClose={() => !changeMutation.isPending && setConfirmation(null)}>
          <div className="modal-panel mx-4 w-full max-w-md space-y-4 rounded-xl border border-border bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-ink">{confirmationTitle}</h2>
            <p className="text-sm text-muted">
              {confirmation === 'skip'
                ? `${meeting.title} on ${occurrenceLabel} will be canceled. Other dates in the series will still run.`
                : `All upcoming meetings in ${meeting.title} will be canceled. Past meetings will stay in your history.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={actionClass}
                disabled={changeMutation.isPending}
                onClick={() => setConfirmation(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="min-h-9 rounded-lg bg-ink px-3 text-sm font-medium text-surface disabled:opacity-50"
                disabled={changeMutation.isPending}
                onClick={() => changeMutation.mutate(confirmation)}
              >
                {changeMutation.isPending ? 'Saving…' : confirmationTitle}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
