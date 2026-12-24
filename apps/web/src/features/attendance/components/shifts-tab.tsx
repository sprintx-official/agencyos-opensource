import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2, Plus, Users } from 'lucide-react'
import { isAxiosError } from 'axios'
import { extractErrorMessage } from '@/shared/lib/api'
import { ConfirmModal } from '@/shared/components/checklist/confirm-modal'
import { useShiftsAdmin, useUpdateShift, useDeleteShift } from '../hooks/use-shifts'
import type { Shift, ShiftWithCount } from '../types'
import { ShiftFormModal } from './shift-form-modal'
import { ManageShiftUsersDialog } from './manage-shift-users-dialog'
import { shiftTimeLabel } from './date-helpers'
import { usePolicy } from '@/shared/hooks/use-policy'

const DAY_PILLS: { value: number; letter: string }[] = [
  { value: 1, letter: 'M' },
  { value: 2, letter: 'T' },
  { value: 3, letter: 'W' },
  { value: 4, letter: 'T' },
  { value: 5, letter: 'F' },
  { value: 6, letter: 'S' },
  { value: 7, letter: 'S' },
]

function formatHours(start: string, end: string): string {
  return `${shiftTimeLabel(start)} – ${shiftTimeLabel(end)}`
}

function WorkingDaysPills({ days }: { days: number[] }) {
  const set = new Set(days)
  return (
    <div className="flex gap-1">
      {DAY_PILLS.map((p, idx) => {
        const active = set.has(p.value)
        return (
          <span
            key={`${p.value}-${idx}`}
            aria-label={`Day ${p.value}${active ? ' active' : ' off'}`}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold ${
              active ? 'bg-ink text-surface' : 'bg-warm text-muted/60'
            }`}
          >
            {p.letter}
          </span>
        )
      })}
    </div>
  )
}

function ActiveSwitch({ shift }: { shift: ShiftWithCount }) {
  const updateShift = useUpdateShift()
  const onToggle = () => {
    updateShift.mutate(
      { id: shift.id, body: { isActive: !shift.isActive } },
      {
        onError: (err) => toast.error(extractErrorMessage(err, 'Failed to update shift')),
      },
    )
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={shift.isActive}
      aria-label={`Toggle ${shift.name} active`}
      onClick={onToggle}
      disabled={updateShift.isPending}
      className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
        shift.isActive ? 'bg-ink' : 'bg-warm border border-border'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${
          shift.isActive ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

interface RowProps {
  shift: ShiftWithCount
  onEdit: (s: Shift) => void
  onDelete: (s: ShiftWithCount) => void
  onManageUsers: (s: ShiftWithCount) => void
}

function ShiftRow({ shift, onEdit, onDelete, onManageUsers }: RowProps) {
  const defaultGrace = usePolicy().defaultGraceMinutes
  return (
    <tr className="border-t border-border hover:bg-warm/40">
      <td className="px-3 py-3 text-sm text-ink font-medium">{shift.name}</td>
      <td className="px-3 py-3 text-sm text-ink tabular-nums">
        {formatHours(shift.startTime, shift.endTime)}
      </td>
      <td className="px-3 py-3 text-sm text-muted tabular-nums">
        {shift.graceMinutes ?? defaultGrace}m
        {shift.graceMinutes === null && <span className="ml-1 text-xs">(company)</span>}
      </td>
      <td className="px-3 py-3">
        <WorkingDaysPills days={shift.workingDays} />
      </td>
      <td className="px-3 py-3">
        <button
          type="button"
          onClick={() => onManageUsers(shift)}
          aria-label={`Manage users for ${shift.name}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-2.5 py-0.5 text-xs text-ink hover:bg-warm transition cursor-pointer tabular-nums"
        >
          <Users className="h-3 w-3 text-muted" />
          {shift.assignedUserCount}
          <span className="text-muted">Manage</span>
        </button>
      </td>
      <td className="px-3 py-3">
        <ActiveSwitch shift={shift} />
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-1">
          <button
            data-manage="teamAttendance"
            type="button"
            onClick={() => onEdit(shift)}
            aria-label={`Edit ${shift.name}`}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-warm hover:text-ink transition"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            data-manage="teamAttendance"
            type="button"
            onClick={() => onDelete(shift)}
            aria-label={`Delete ${shift.name}`}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-warm hover:text-tag-red-text transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>
    </tr>
  )
}

export function ShiftsTab() {
  const { data, isLoading, isError, error, refetch } = useShiftsAdmin()
  const deleteShift = useDeleteShift()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Shift | undefined>(undefined)
  const [managingUsers, setManagingUsers] = useState<ShiftWithCount | null>(null)
  const [pendingDelete, setPendingDelete] = useState<ShiftWithCount | null>(null)

  const openCreate = () => {
    setEditing(undefined)
    setModalOpen(true)
  }
  const openEdit = (s: Shift) => {
    setEditing(s)
    setModalOpen(true)
  }
  const closeModal = () => {
    setModalOpen(false)
    setEditing(undefined)
  }

  const confirmDelete = (s: ShiftWithCount) => {
    deleteShift.mutate(s.id, {
      onSuccess: () => toast.success('Shift deleted'),
      onError: (err) => {
        if (isAxiosError(err) && err.response?.status === 409) {
          toast.error(`Reassign ${s.assignedUserCount} user(s) first`)
          return
        }
        toast.error(extractErrorMessage(err, 'Failed to delete shift'))
      },
    })
    setPendingDelete(null)
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2
            className="text-xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Shifts
          </h2>
          <p className="text-xs text-muted">
            Define and manage shift timings, grace, and working days.
          </p>
        </div>
        <button
          data-manage="teamAttendance"
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-surface transition hover:bg-accent"
        >
          <Plus className="h-3.5 w-3.5" />
          New Shift
        </button>
      </div>

      <div className="rounded-xl border border-border bg-white overflow-hidden">
        {isLoading ? (
          <div className="px-4 py-8 text-center text-sm text-muted">Loading shifts…</div>
        ) : isError ? (
          <div className="px-4 py-8 text-center text-sm">
            <p className="text-tag-red-text">
              {extractErrorMessage(error, 'Failed to load shifts')}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-2 inline-flex h-8 cursor-pointer items-center rounded-full border border-border px-3 text-xs text-ink hover:bg-warm"
            >
              Retry
            </button>
          </div>
        ) : !data || data.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm text-muted">No shifts yet. Create the first one.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-warm/50 text-[10px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Hours</th>
                  <th className="px-3 py-2">Grace</th>
                  <th className="px-3 py-2">Working Days</th>
                  <th className="px-3 py-2">Users</th>
                  <th className="px-3 py-2">Active</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.map((shift) => (
                  <ShiftRow
                    key={shift.id}
                    shift={shift}
                    onEdit={openEdit}
                    onDelete={setPendingDelete}
                    onManageUsers={setManagingUsers}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ShiftFormModal open={modalOpen} shift={editing} onClose={closeModal} />
      <ManageShiftUsersDialog shift={managingUsers} onClose={() => setManagingUsers(null)} />
      <ConfirmModal
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && confirmDelete(pendingDelete)}
        title="Delete shift"
        message={
          pendingDelete
            ? `Delete shift "${pendingDelete.name}"? This cannot be undone.${
                pendingDelete.assignedUserCount > 0
                  ? ` ${pendingDelete.assignedUserCount} user(s) currently assigned.`
                  : ''
              }`
            : ''
        }
        confirmLabel="Delete"
        danger
      />
    </div>
  )
}
