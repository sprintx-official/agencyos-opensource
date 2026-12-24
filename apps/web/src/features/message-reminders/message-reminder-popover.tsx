import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BellRing, Check } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ClickupDateTimePicker, quickReminderDate } from '@/shared/components/date-time-picker'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { extractErrorMessage } from '@/shared/lib/api'
import { createMessageReminder } from './api'
import { useAuthStore } from '@/shared/lib/auth'
import { useMessageReminderStore, type MessageReminderMember } from './message-reminder-store'

export function MessageReminderPopover() {
  const panelRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()
  const currentUser = useAuthStore((state) => state.user)
  const { isOpen, messageId, position, members, close } = useMessageReminderStore()
  const adjusted = useClampToViewport(panelRef, position)
  const [remindAt, setRemindAt] = useState(() => quickReminderDate('twenty-minutes').toISOString())
  const [assigneeIds, setAssigneeIds] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)

  const people = useMemo(() => {
    const byId = new Map<string, MessageReminderMember>()
    if (currentUser) {
      byId.set(currentUser.id, {
        id: currentUser.id,
        firstName: currentUser.firstName ?? '',
        lastName: currentUser.lastName ?? '',
        avatarUrl: currentUser.avatarUrl,
        role: currentUser.role,
      })
    }
    for (const member of members) if (!byId.has(member.id)) byId.set(member.id, member)
    return [...byId.values()]
  }, [currentUser, members])

  useEffect(() => {
    if (!isOpen) return
    setRemindAt(quickReminderDate('twenty-minutes').toISOString())
    setAssigneeIds(new Set(currentUser?.id ? [currentUser.id] : []))
    setError(null)
  }, [isOpen, messageId, currentUser?.id])

  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Element
      if (!panelRef.current?.contains(target) && !target.closest('[data-date-time-picker-panel]')) {
        close()
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [close, isOpen])

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!messageId) throw new Error('Message is unavailable')
      await createMessageReminder({ messageId, remindAt, assigneeIds: [...assigneeIds] })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['calendar-timeline'] })
      toast.success('Reminder created')
      close()
    },
    onError: (cause) => {
      setError(extractErrorMessage(cause, 'Failed to create reminder'))
    },
  })

  if (!isOpen || !messageId || !position) return null

  const toggleAssignee = (userId: string) => {
    setAssigneeIds((current) => {
      const next = new Set(current)
      if (next.has(userId)) next.delete(userId)
      else next.add(userId)
      return next
    })
    setError(null)
  }

  return (
    <div
      ref={panelRef}
      data-message-reminder
      role="dialog"
      aria-label="Set message reminder"
      className="fixed z-[70] w-[350px] rounded-xl border border-slate-200 bg-white p-4 shadow-2xl"
      style={{ top: adjusted?.top ?? position.y, left: adjusted?.left ?? position.x }}
    >
      <div className="mb-3 flex items-center gap-2">
        <BellRing className="h-4 w-4 text-slate-500" />
        <h2 className="text-sm font-semibold text-slate-900">Set reminder</h2>
      </div>

      <div data-reminder-date>
        <ClickupDateTimePicker value={remindAt} onChange={setRemindAt} minDate={new Date()} />
      </div>

      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Remind</p>
        <div className="max-h-48 space-y-1 overflow-y-auto">
          {people.map((person) => {
            const selected = assigneeIds.has(person.id)
            const name = `${person.firstName} ${person.lastName}`.trim()
            return (
              <label
                key={person.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  value={person.id}
                  checked={selected}
                  onChange={() => toggleAssignee(person.id)}
                  className="sr-only"
                />
                <UserAvatar name={name} src={person.avatarUrl} userId={person.id} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                  {name}
                  {person.id === currentUser?.id ? (
                    <span className="text-slate-400"> (you)</span>
                  ) : null}
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
              </label>
            )
          })}
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={close}
          className="rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
        >
          Cancel
        </button>
        <button
          data-manage="conversations"
          type="button"
          disabled={createMutation.isPending || assigneeIds.size === 0}
          onClick={() => {
            setError(null)
            createMutation.mutate()
          }}
          className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {createMutation.isPending ? 'Creating...' : 'Create reminder'}
        </button>
      </div>
    </div>
  )
}
