import { Modal } from '@/shared/components/modal'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { X, Search, Check, Plus } from 'lucide-react'
import type { User } from '@agencyos/types'
import { extractErrorMessage } from '@/shared/lib/api'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useAssignUserShift, useShiftUsers } from '../hooks/use-shifts'
import type { ShiftWithCount } from '../types'
import { isEmployeeAssignedToShift, isShiftManageEligible } from './shift-user-eligibility'

interface Props {
  shift: ShiftWithCount | null
  onClose: () => void
}

function fmtTime(t: string) {
  return t.slice(0, 5)
}

export function ManageShiftUsersDialog({ shift, onClose }: Props) {
  const [query, setQuery] = useState('')

  const { data: users = [], isLoading } = useShiftUsers(shift != null)

  const assign = useAssignUserShift()

  const sorted = useMemo(() => {
    if (!shift) return []
    const eligible = users.filter((u) => isShiftManageEligible(u, shift.id))
    const q = query.trim().toLowerCase()
    const filtered = q
      ? eligible.filter((u) =>
          `${u.firstName} ${u.lastName} ${u.email ?? ''}`.toLowerCase().includes(q),
        )
      : eligible
    return filtered.slice().sort((a, b) => {
      const aOn = a.shift?.id === shift.id ? 0 : 1
      const bOn = b.shift?.id === shift.id ? 0 : 1
      if (aOn !== bOn) return aOn - bOn
      return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
    })
  }, [users, query, shift])

  if (!shift) return null

  const onAssign = (user: User) => {
    assign.mutate(
      { userId: user.id, shiftId: shift.id },
      {
        onSuccess: () => toast.success(`${user.firstName} added to ${shift.name}`),
        onError: (err) => toast.error(extractErrorMessage(err, 'Failed to assign')),
      },
    )
  }

  const onRemove = (user: User) => {
    assign.mutate(
      { userId: user.id, shiftId: null },
      {
        onSuccess: () => toast.success(`${user.firstName} removed from ${shift.name}`),
        onError: (err) => toast.error(extractErrorMessage(err, 'Failed to remove')),
      },
    )
  }

  const assignedCount = users.filter((u) => isEmployeeAssignedToShift(u, shift.id)).length

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabelledBy="manage-users-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    >
      <div
        className="flex w-full max-w-2xl max-h-[85vh] flex-col rounded-2xl border border-border bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h2
              id="manage-users-heading"
              className="text-xl text-ink leading-tight"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {shift.name}
            </h2>
            <p className="text-xs text-muted mt-0.5 tabular-nums">
              {fmtTime(shift.startTime)}–{fmtTime(shift.endTime)} · {assignedCount} assigned
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-warm transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-border px-6 py-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search users…"
              className="w-full rounded-full border border-border bg-warm/30 pl-9 pr-3 py-2 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-ink"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {isLoading ? (
            <div className="px-4 py-8 text-center text-sm text-muted">Loading users…</div>
          ) : sorted.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted">No users match.</div>
          ) : (
            <ul>
              {sorted.map((user) => {
                const onThisShift = user.shift?.id === shift.id
                return (
                  <li
                    key={user.id}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-warm/40"
                  >
                    <UserAvatar
                      name={`${user.firstName} ${user.lastName}`}
                      src={user.avatarUrl}
                      userId={user.id}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-ink truncate">
                        {user.firstName} {user.lastName}
                      </div>
                      <div className="text-[11px] text-muted uppercase tracking-wide">
                        {user.role}
                      </div>
                    </div>
                    {onThisShift ? (
                      <button
                        data-manage="teamAttendance"
                        type="button"
                        onClick={() => onRemove(user)}
                        disabled={assign.isPending}
                        className="inline-flex items-center gap-1 rounded-full border border-tag-green-text/30 bg-tag-green px-3 py-1 text-[11px] font-medium text-tag-green-text hover:border-tag-green-text disabled:opacity-50 transition cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                        Assigned
                      </button>
                    ) : (
                      <button
                        data-manage="teamAttendance"
                        type="button"
                        onClick={() => onAssign(user)}
                        disabled={assign.isPending}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1 text-[11px] font-medium text-ink hover:bg-warm disabled:opacity-50 transition cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Assign
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex justify-end border-t border-border px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 cursor-pointer items-center rounded-full border border-border bg-white px-4 text-sm text-ink hover:bg-warm transition"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  )
}
