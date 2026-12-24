import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus, Edit3, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import type { TeamInfo } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import {
  createGlobalMeetingScheduleException,
  createMeetingScheduleException,
  deleteGlobalMeetingScheduleException,
  deleteMeetingSchedule,
  deleteMeetingScheduleException,
  fetchMeetingScheduleExceptions,
  fetchMeetingSchedules,
  meetingScheduleKeys,
} from '../api'
import {
  meetingTypeLabels,
  type MeetingScheduleExceptionInfo,
  type MeetingScheduleInfo,
  type UserOption,
} from '../types'
import { canManageGlobalScheduleException, canManageMeetingSchedule } from './meeting-permissions'
import {
  MeetingScheduleExceptionDialog,
  type ExceptionDraft,
} from './meeting-schedule-exception-dialog'
import { MeetingScheduleFormDialog } from './meeting-schedule-form-dialog'
import { MeetingScheduleMonthView } from './meeting-schedule-month-view'
import { getCurrentMonthValue } from './meeting-schedule-values'

interface Props {
  users: UserOption[]
  teams: TeamInfo[]
}

function schedulePeopleLabel(schedule: MeetingScheduleInfo, teams: TeamInfo[]): string {
  const teamIds = schedule.teamIds?.length
    ? schedule.teamIds
    : schedule.teamId
      ? [schedule.teamId]
      : []
  if (teamIds.length > 0) {
    const names = teamIds.map((id) => teams.find((team) => team.id === id)?.name ?? 'Team')
    return names.join(', ')
  }
  const count = schedule.participants.length
  if (count === 1) return '1 member'
  return `${count} members`
}

export function MeetingSchedulesView({ users, teams }: Props) {
  const queryClient = useQueryClient()
  const authUser = useAuthStore((s) => s.user)
  const [month, setMonth] = useState(getCurrentMonthValue())
  const [editingSchedule, setEditingSchedule] = useState<MeetingScheduleInfo | null>(null)
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null)
  const [exceptionDraft, setExceptionDraft] = useState<ExceptionDraft | null>(null)
  const [exceptionReason, setExceptionReason] = useState('')

  const { data: schedules = [], isLoading: schedulesLoading } = useQuery({
    queryKey: meetingScheduleKeys.all,
    queryFn: fetchMeetingSchedules,
  })

  const { data: exceptions = [] } = useQuery({
    queryKey: meetingScheduleKeys.exceptions(month),
    queryFn: () => fetchMeetingScheduleExceptions(month),
  })

  useEffect(() => {
    if (selectedScheduleId && schedules.some((schedule) => schedule.id === selectedScheduleId))
      return
    setSelectedScheduleId(schedules[0]?.id ?? null)
  }, [schedules, selectedScheduleId])

  const selectedSchedule = useMemo(
    () => schedules.find((schedule) => schedule.id === selectedScheduleId) ?? null,
    [schedules, selectedScheduleId],
  )

  const canManageGlobal = canManageGlobalScheduleException({ role: authUser?.role })
  const canManageSelectedSchedule = selectedSchedule
    ? canManageMeetingSchedule({
        userId: authUser?.id,
        role: authUser?.role,
        createdById: selectedSchedule.createdById,
      })
    : false

  const invalidateSchedules = () => {
    queryClient.invalidateQueries({ queryKey: meetingScheduleKeys.all })
    queryClient.invalidateQueries({ queryKey: meetingScheduleKeys.exceptions(month) })
    queryClient.invalidateQueries({ queryKey: ['meetings'] })
  }

  const deleteScheduleMutation = useMutation({
    mutationFn: deleteMeetingSchedule,
    onSuccess: () => {
      invalidateSchedules()
      toast.success('Schedule deleted')
    },
    onError: (err: unknown) => {
      toast.error(extractErrorMessage(err, 'Failed to delete schedule'))
    },
  })

  const createGlobalExceptionMutation = useMutation({
    mutationFn: createGlobalMeetingScheduleException,
    onSuccess: () => {
      invalidateSchedules()
      setExceptionDraft(null)
      setExceptionReason('')
      toast.success('No-meeting day added')
    },
    onError: (err: unknown) => {
      toast.error(extractErrorMessage(err, 'Failed to add no-meeting day'))
    },
  })

  const deleteGlobalExceptionMutation = useMutation({
    mutationFn: deleteGlobalMeetingScheduleException,
    onSuccess: () => {
      invalidateSchedules()
      toast.success('No-meeting day cleared')
    },
    onError: (err: unknown) => {
      toast.error(extractErrorMessage(err, 'Failed to clear no-meeting day'))
    },
  })

  const createScheduleExceptionMutation = useMutation({
    mutationFn: createMeetingScheduleException,
    onSuccess: () => {
      invalidateSchedules()
      setExceptionDraft(null)
      setExceptionReason('')
      toast.success('Schedule day blocked')
    },
    onError: (err: unknown) => {
      toast.error(extractErrorMessage(err, 'Failed to block schedule day'))
    },
  })

  const deleteScheduleExceptionMutation = useMutation({
    mutationFn: deleteMeetingScheduleException,
    onSuccess: () => {
      invalidateSchedules()
      toast.success('Schedule day restored')
    },
    onError: (err: unknown) => {
      toast.error(extractErrorMessage(err, 'Failed to restore schedule day'))
    },
  })

  function handleCreateGlobalException(date: string) {
    setExceptionDraft({ kind: 'global', date })
    setExceptionReason('Public holiday')
  }

  function handleCreateScheduleException(date: string, schedule: MeetingScheduleInfo) {
    setExceptionDraft({ kind: 'schedule', date, schedule })
    setExceptionReason('No meeting')
  }

  function handleExceptionSubmit(e: FormEvent) {
    e.preventDefault()
    if (!exceptionDraft) return
    const reason = exceptionReason.trim()
    if (!reason) return
    if (exceptionDraft.kind === 'global') {
      createGlobalExceptionMutation.mutate({ date: exceptionDraft.date, reason })
      return
    }
    createScheduleExceptionMutation.mutate({
      scheduleId: exceptionDraft.schedule.id,
      date: exceptionDraft.date,
      reason,
    })
  }

  const exceptionPending =
    createGlobalExceptionMutation.isPending || createScheduleExceptionMutation.isPending

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-5">
      <div className="space-y-4">
        <div className="bg-white border border-border rounded-xl overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
            <div>
              <p className="text-xs text-muted uppercase tracking-wider font-medium">Schedules</p>
              <h2 className="text-lg font-semibold text-ink">{schedules.length}</h2>
            </div>
          </div>

          <div className="max-h-[660px] overflow-y-auto">
            {schedulesLoading ? (
              <div className="flex items-center justify-center py-16">
                <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" />
              </div>
            ) : schedules.length === 0 ? (
              <div className="p-8 text-center">
                <div className="w-10 h-10 rounded-full bg-warm flex items-center justify-center mx-auto mb-3">
                  <CalendarPlus className="w-5 h-5 text-muted" />
                </div>
                <p className="text-sm text-muted">No schedules found</p>
              </div>
            ) : (
              schedules.map((schedule) => {
                const selected = selectedScheduleId === schedule.id
                const canManage = canManageMeetingSchedule({
                  userId: authUser?.id,
                  role: authUser?.role,
                  createdById: schedule.createdById,
                })

                return (
                  <div
                    key={schedule.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedScheduleId(schedule.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedScheduleId(schedule.id)
                      }
                    }}
                    className={`w-full text-left px-4 py-3 border-b border-border transition-colors ${
                      selected ? 'bg-warm' : 'bg-white hover:bg-surface'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-semibold text-ink truncate">
                            {schedule.title}
                          </p>
                          {!schedule.isActive && (
                            <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium">
                              Paused
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted truncate">
                          {schedule.sessionLabel || meetingTypeLabels[schedule.meetingType]}
                        </p>
                      </div>
                      {canManage && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            data-manage="meetings"
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingSchedule(schedule)
                            }}
                            className="p-1.5 rounded text-muted hover:text-ink hover:bg-white transition-colors"
                            title="Edit schedule"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            data-manage="meetings"
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              deleteScheduleMutation.mutate(schedule.id)
                            }}
                            className="p-1.5 rounded text-tag-red-text hover:text-red-700 hover:bg-tag-red transition-colors"
                            title="Delete schedule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs text-muted flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {schedulePeopleLabel(schedule, teams)}
                      </span>
                      <span className="text-border">.</span>
                      <span>{schedule.startTimeLocal}</span>
                      <span className="text-border">.</span>
                      <span>{schedule.durationMinutes} min</span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {selectedSchedule && (
          <div className="bg-white border border-border rounded-xl p-4">
            <p className="text-xs text-muted uppercase tracking-wider font-medium mb-2">Selected</p>
            <p className="text-sm font-semibold text-ink">{selectedSchedule.title}</p>
            <p className="text-xs text-muted mt-1">
              {selectedSchedule.startDate}
              {selectedSchedule.endDate ? ` to ${selectedSchedule.endDate}` : ''}
            </p>
            {selectedSchedule.agendaText && (
              <p className="mt-3 text-xs text-ink/70 leading-relaxed line-clamp-4">
                {selectedSchedule.agendaText}
              </p>
            )}
          </div>
        )}
      </div>

      <MeetingScheduleMonthView
        month={month}
        schedules={schedules}
        exceptions={exceptions}
        selectedScheduleId={selectedScheduleId}
        canManageGlobalExceptions={canManageGlobal}
        canManageSelectedSchedule={canManageSelectedSchedule}
        onMonthChange={setMonth}
        onCreateGlobalException={handleCreateGlobalException}
        onDeleteGlobalException={(exception: MeetingScheduleExceptionInfo) =>
          deleteGlobalExceptionMutation.mutate(exception.id)
        }
        onCreateScheduleException={handleCreateScheduleException}
        onDeleteScheduleException={(exception, schedule) =>
          deleteScheduleExceptionMutation.mutate({
            scheduleId: schedule.id,
            exceptionId: exception.id,
          })
        }
      />

      {editingSchedule && (
        <MeetingScheduleFormDialog
          open={!!editingSchedule}
          onClose={() => setEditingSchedule(null)}
          schedule={editingSchedule}
          users={users}
          teams={teams}
        />
      )}

      <MeetingScheduleExceptionDialog
        draft={exceptionDraft}
        reason={exceptionReason}
        pending={exceptionPending}
        onClose={() => {
          setExceptionDraft(null)
          setExceptionReason('')
        }}
        onReasonChange={setExceptionReason}
        onSubmit={handleExceptionSubmit}
      />
    </div>
  )
}
