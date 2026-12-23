import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { SelectMenu } from '@/shared/components/select-menu'
import { useReminderAssignees, useSaveReminder } from '../api'
import { useAuthStore } from '@/shared/lib/auth'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { Modal } from '@/shared/components/modal'
import { UserAvatar } from '@/shared/components/user-avatar'
import { ClickupDateTimePicker } from '@/shared/components/date-time-picker'
import type { CalendarEventInfo } from '@agencyos/types'

interface ReminderFormDialogProps {
  open: boolean
  onClose: () => void
  event?: CalendarEventInfo
  defaultStartTime?: string
}

const TYPE_OPTIONS = [
  { value: 'REMINDER', label: 'Reminder' },
  { value: 'TIME_BLOCK', label: 'Time Block' },
] as const

const defaultForm = {
  title: '',
  type: 'REMINDER' as 'REMINDER' | 'TIME_BLOCK',
  startTime: '',
  endTime: '',
  isAllDay: false,
  description: '',
}

export function ReminderFormDialog({
  open,
  onClose,
  event,
  defaultStartTime,
}: ReminderFormDialogProps) {
  const isEdit = !!event
  const currentUserId = useAuthStore((s) => s.user?.id)
  const [form, setForm] = useState(defaultForm)
  const [assigneeIds, setAssigneeIds] = useState<Set<string>>(new Set())

  const { data: users = [] } = useReminderAssignees(open)

  useEffect(() => {
    if (open) {
      if (isEdit && event) {
        setForm({
          title: event.title,
          type: event.type as 'REMINDER' | 'TIME_BLOCK',
          startTime: event.startTime,
          endTime: event.endTime,
          isAllDay: event.isAllDay,
          description: event.description || '',
        })
        setAssigneeIds(new Set(event.assignees?.map((a) => a.id) ?? []))
      } else {
        const start = defaultStartTime || ''
        const end = defaultStartTime
          ? new Date(new Date(defaultStartTime).getTime() + 30 * 60000).toISOString()
          : ''
        setForm({
          ...defaultForm,
          startTime: start,
          endTime: end,
        })
        setAssigneeIds(new Set(currentUserId ? [currentUserId] : []))
      }
    }
  }, [open, event, isEdit, defaultStartTime, currentUserId])

  const saveMutation = useSaveReminder(event?.id, onClose)

  const isPending = saveMutation.isPending

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) return toast.error('Title is required')
    if (!form.startTime) return toast.error('Start time is required')
    if (!form.endTime) return toast.error('End time is required')
    if (new Date(form.endTime) <= new Date(form.startTime))
      return toast.error('End time must be after start time')
    saveMutation.mutate({ data: form, assigneeIds: Array.from(assigneeIds) })
  }

  function set(field: keyof typeof form, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function toggleAssignee(id: string) {
    setAssigneeIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-lg mx-4 sm:mx-0 max-h-[90vh] flex flex-col modal-panel">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <h2
            className="text-2xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {isEdit ? 'Edit Reminder' : 'Add Reminder'}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-ink transition-colors p-1.5 hover:bg-warm rounded-lg"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form
          id="reminder-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
        >
          <div>
            <label className={labelClass}>Title *</label>
            <input
              type="text"
              className={inputClass}
              placeholder="Quick reminder..."
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Type</label>
            <SelectMenu
              value={form.type}
              options={TYPE_OPTIONS}
              onChange={(v) => set('type', v)}
              ariaLabel="Type"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Start *</label>
              <ClickupDateTimePicker
                value={form.startTime || null}
                onChange={(value) => set('startTime', value)}
              />
            </div>
            <div>
              <label className={labelClass}>End *</label>
              <ClickupDateTimePicker
                value={form.endTime || null}
                onChange={(value) => set('endTime', value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isAllDay}
              onChange={(e) => set('isAllDay', e.target.checked)}
              className="rounded border-border text-accent focus:ring-accent"
            />
            <span className="text-sm text-ink">All day</span>
          </label>
          <div>
            <label className={labelClass}>Description (optional)</label>
            <textarea
              className={inputClass}
              rows={3}
              placeholder="Add a description..."
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Assignees ({assigneeIds.size})</label>
            <div className="border border-border rounded-lg max-h-44 overflow-y-auto divide-y divide-border">
              {users.map((u) => {
                const fullName = `${u.firstName} ${u.lastName}`
                return (
                  <label
                    key={u.id}
                    className="flex items-center gap-2.5 px-3 py-2 hover:bg-warm/50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={assigneeIds.has(u.id)}
                      onChange={() => toggleAssignee(u.id)}
                      className="rounded border-border text-accent focus:ring-accent"
                    />
                    <UserAvatar name={fullName} src={u.avatarUrl} userId={u.id} size="sm" />
                    <span className="text-sm text-ink flex-1">
                      {fullName}
                      {u.id === currentUserId && <span className="text-muted"> (you)</span>}
                    </span>
                    <span className="text-[10px] text-muted">{u.role}</span>
                  </label>
                )
              })}
            </div>
          </div>
        </form>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-surface/80 backdrop-blur-sm rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-muted hover:text-ink border border-border rounded-lg hover:bg-warm transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="reminder-form"
            disabled={isPending}
            className="px-4 py-2 text-sm bg-accent text-surface rounded-lg hover:bg-accent/90 transition-colors disabled:opacity-50"
          >
            {isPending ? 'Saving...' : isEdit ? 'Update' : 'Create'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
