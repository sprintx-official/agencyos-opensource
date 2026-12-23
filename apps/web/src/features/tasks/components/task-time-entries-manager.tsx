import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { ConfirmModal } from '@/shared/components/checklist'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Save, X } from 'lucide-react'
import { toast } from 'sonner'
import type { TaskTimeEntryInfo } from '@agencyos/types'
import {
  deleteTaskTime,
  getTaskActiveTimers,
  logTaskTime,
  stopTaskTimer,
  updateTaskTime,
} from '../api'
import { formatHours } from '../tasks.utils'
import { canManageTaskTimeEntryUser } from './task-permissions'
import {
  entryDate,
  initials,
  today,
  toTimeEntryPayload,
  userName,
  type TimeEntryDraft,
} from './task-time-entry-utils'
import type { PopoverPosition, TaskTimeEntriesManagerProps } from './task-time-entry-types'
import { TaskActiveTimersSection } from './task-active-timers-section'
import { TaskTimeEntryActions } from './task-time-entry-actions'
import { TaskTimeEntryCreateForm } from './task-time-entry-create-form'

export function TaskTimeEntriesManager({
  taskId,
  assignedUserId,
  totalLogged,
  entries,
  users,
  actor,
  ledMemberIds,
  open,
  onClose,
  anchorRef,
  initialDate,
}: TaskTimeEntriesManagerProps) {
  const createPortal = useModalPortal(() => {
    onClose()
  })
  const queryClient = useQueryClient()
  const popoverRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<PopoverPosition | null>(null)
  const assignedUser = useMemo(
    () => users.find((u) => u.id === assignedUserId) ?? null,
    [assignedUserId, users],
  )
  const assignedEntries = useMemo(
    () => [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [entries],
  )
  const canManageAssignedUser =
    !!assignedUser &&
    assignedUser.status === 'ACTIVE' &&
    assignedUser.role !== 'CLIENT' &&
    canManageTaskTimeEntryUser(actor, assignedUserId, ledMemberIds)
  const [draft, setDraft] = useState<TimeEntryDraft>({
    userId: assignedUserId,
    hours: '',
    date: initialDate ?? today(),
    description: '',
  })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<TimeEntryDraft | null>(null)

  useEffect(() => {
    setDraft((current) => ({
      ...current,
      userId: assignedUserId,
      date: initialDate ?? current.date,
    }))
  }, [assignedUserId, initialDate])

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['task', taskId] })
    queryClient.invalidateQueries({ queryKey: ['tasks'] })
    queryClient.invalidateQueries({ queryKey: ['task-timeline', taskId] })
    queryClient.invalidateQueries({ queryKey: ['task-active-timers', taskId] })
    queryClient.invalidateQueries({ queryKey: ['team-hours'] })
    queryClient.invalidateQueries({ queryKey: ['team-lead-dashboard', 'hours'] })
  }

  const activeTimersQuery = useQuery({
    queryKey: ['task-active-timers', taskId],
    queryFn: async () => (await getTaskActiveTimers(taskId)).data.data,
    enabled: open && canManageAssignedUser,
  })

  const activeTimers = useMemo(
    () =>
      [...(activeTimersQuery.data ?? [])].sort(
        (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime(),
      ),
    [activeTimersQuery.data],
  )

  const createMutation = useMutation({
    mutationFn: (payload: NonNullable<ReturnType<typeof toTimeEntryPayload>>) =>
      logTaskTime(taskId, payload),
    onSuccess: () => {
      setDraft({ userId: assignedUserId, hours: '', date: initialDate ?? today(), description: '' })
      refresh()
      toast.success('Time entry logged')
    },
    onError: () => toast.error('Failed to log time entry'),
  })

  const updateMutation = useMutation({
    mutationFn: ({
      entryId,
      payload,
    }: {
      entryId: string
      payload: NonNullable<ReturnType<typeof toTimeEntryPayload>>
    }) => updateTaskTime(taskId, entryId, payload),
    onSuccess: () => {
      setEditingId(null)
      setEditDraft(null)
      refresh()
      toast.success('Time entry updated')
    },
    onError: () => toast.error('Failed to update time entry'),
  })

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const deleteMutation = useMutation({
    mutationFn: (entryId: string) => deleteTaskTime(taskId, entryId),
    onSuccess: () => {
      refresh()
      setConfirmDeleteId(null)
      toast.success('Time entry deleted')
    },
    onError: () => {
      setConfirmDeleteId(null)
      toast.error('Failed to delete time entry')
    },
  })

  const stopTimerMutation = useMutation({
    mutationFn: (userId: string) => stopTaskTimer(taskId, userId),
    onSuccess: () => {
      refresh()
      toast.success('Timer stopped and logged')
    },
    onError: () => toast.error('Failed to stop timer'),
  })

  useLayoutEffect(() => {
    if (!open || !canManageAssignedUser) {
      setPosition(null)
      return
    }

    let frameId: number | null = null
    const readPosition = () => {
      const rect = anchorRef.current?.getBoundingClientRect()
      const width = Math.min(360, window.innerWidth - 24)
      const leftFromAnchor = rect ? rect.left + rect.width / 2 - width / 2 : window.innerWidth / 2
      setPosition({
        top: rect ? rect.bottom + 8 : 72,
        left: Math.max(12, Math.min(leftFromAnchor, window.innerWidth - width - 12)),
        width,
      })
      frameId = null
    }
    const updatePosition = () => {
      if (frameId !== null) return
      frameId = window.requestAnimationFrame(readPosition)
    }

    readPosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      if (frameId !== null) window.cancelAnimationFrame(frameId)
    }
  }, [anchorRef, canManageAssignedUser, open])

  useEffect(() => {
    if (!open || confirmDeleteId) return

    const closeOnOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (popoverRef.current?.contains(target)) return
      if (anchorRef.current?.contains(target)) return
      onClose()
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [anchorRef, confirmDeleteId, onClose, open])

  if (!canManageAssignedUser || !open || !position) return null

  const submitCreate = () => {
    const payload = toTimeEntryPayload(draft)
    if (!payload) return toast.error('Enter a valid time like 3h 20m')
    createMutation.mutate(payload)
  }

  const startEdit = (entry: TaskTimeEntryInfo) => {
    setEditingId(entry.id)
    setEditDraft({
      userId: entry.userId,
      hours: formatHours(Number(entry.hours)),
      date: entryDate(entry.date),
      description: entry.description ?? '',
    })
  }

  const submitEdit = (entryId: string) => {
    if (!editDraft) return
    const payload = toTimeEntryPayload(editDraft)
    if (!payload) return toast.error('Enter a valid time like 3h 20m')
    updateMutation.mutate({ entryId, payload })
  }

  return createPortal(
    <div
      ref={popoverRef}
      style={{ top: position.top, left: position.left, width: position.width }}
      className="fixed z-[10000] flex max-h-[420px] flex-col overflow-hidden rounded-xl border border-border bg-white shadow-2xl"
    >
      <div className="border-b border-border p-3">
        <div className="flex items-center justify-between text-ink">
          <h2 className="text-sm font-semibold">Time on this task</h2>
          <span className="text-sm font-semibold tabular-nums">{formatHours(totalLogged)}</span>
        </div>
      </div>

      <div className="overflow-y-auto">
        <div className="border-b border-border">
          <div className="flex items-center gap-2 px-3 py-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
              {initials(assignedUser)}
            </div>
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
              {userName(assignedUser)}
            </span>
            <ChevronDown className="h-4 w-4 text-muted" />
          </div>

          <TaskTimeEntryCreateForm
            draft={draft}
            isPending={createMutation.isPending}
            onChange={setDraft}
            onSubmit={submitCreate}
          />
        </div>

        <div className="p-3">
          <TaskActiveTimersSection
            timers={activeTimers}
            isStopping={stopTimerMutation.isPending}
            onStop={(userId) => stopTimerMutation.mutate(userId)}
          />
          <h3 className="mb-2 text-sm font-medium text-muted">Time Entries</h3>
          {assignedEntries.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-muted">
              No time logged yet
            </p>
          ) : (
            <div className="space-y-2">
              {assignedEntries.map((entry) => {
                const canManage = canManageAssignedUser
                const isEditing = editingId === entry.id && editDraft
                return (
                  <div key={entry.id} className="rounded-lg border border-border bg-white p-2.5">
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="truncate text-sm font-medium text-ink">
                          {userName(assignedUser)}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={editDraft.hours}
                            onChange={(e) =>
                              setEditDraft((v) => v && { ...v, hours: e.target.value })
                            }
                            className="rounded-md border border-border px-2 py-2 text-sm outline-none"
                          />
                          <DateInput
                            type="date"
                            value={editDraft.date}
                            onChange={(e) =>
                              setEditDraft((v) => v && { ...v, date: e.target.value })
                            }
                            className="cursor-pointer rounded-md border border-border px-2 py-2 text-sm outline-none"
                          />
                        </div>
                        <input
                          value={editDraft.description}
                          onChange={(e) =>
                            setEditDraft((v) => v && { ...v, description: e.target.value })
                          }
                          placeholder="Notes"
                          className="w-full rounded-md border border-border px-2 py-2 text-sm outline-none"
                        />
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            title="Cancel"
                            onClick={() => {
                              setEditingId(null)
                              setEditDraft(null)
                            }}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-border text-muted hover:bg-warm"
                          >
                            <X className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Save"
                            onClick={() => submitEdit(entry.id)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md bg-ink text-white hover:opacity-90"
                          >
                            <Save className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        role={canManage ? 'button' : undefined}
                        tabIndex={canManage ? 0 : undefined}
                        onClick={() => canManage && startEdit(entry)}
                        onKeyDown={(e) => {
                          if (canManage && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault()
                            startEdit(entry)
                          }
                        }}
                        className={`flex w-full items-center justify-between gap-3 text-left ${
                          canManage ? 'cursor-pointer' : ''
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
                            {initials(entry.user)}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-ink">
                              {userName(entry.user)}
                            </div>
                            <div className="text-xs text-muted">
                              {entryDate(entry.date)}
                              {entry.description ? ` · ${entry.description}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="text-sm font-semibold tabular-nums text-ink">
                            {formatHours(Number(entry.hours))}
                          </span>
                          {canManage && (
                            <TaskTimeEntryActions
                              onEdit={() => startEdit(entry)}
                              onDelete={() => setConfirmDeleteId(entry.id)}
                            />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
      <ConfirmModal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => confirmDeleteId && deleteMutation.mutate(confirmDeleteId)}
        title="Delete time entry"
        message="Delete this time entry?"
        confirmLabel="Delete"
        pending={deleteMutation.isPending}
        danger
      />
    </div>,
    document.body,
  )
}
