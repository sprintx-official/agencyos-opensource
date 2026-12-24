import { useState } from 'react'
import { toast } from 'sonner'
import { SelectMenu } from '@/shared/components/select-menu'
import { extractErrorMessage } from '@/shared/lib/api'
import { useActiveShifts, useAssignUserShift } from '@/features/attendance/hooks/use-shifts'
import type { EmployeeRecord } from '../types'

function shiftLabel(shift: NonNullable<EmployeeRecord['user']['shift']>) {
  return `${shift.name} · ${shift.startTime}–${shift.endTime}`
}

export function EmployeeShift({ user }: { user: EmployeeRecord['user'] }) {
  const [selection, setSelection] = useState<string | null>(null)
  const editing = selection !== null
  const shifts = useActiveShifts(editing)
  const save = useAssignUserShift()
  const current = user.shift?.id ?? ''
  const options = [
    { value: '', label: 'No shift assigned' },
    ...(shifts.data ?? []).map((shift) => ({ value: shift.id, label: shiftLabel(shift) })),
  ]
  if (user.shift && !options.some(({ value }) => value === current)) {
    options.push({ value: current, label: shiftLabel(user.shift) })
  }

  async function submit() {
    if (selection === null) return
    try {
      await save.mutateAsync({ userId: user.id, shiftId: selection || null })
      setSelection(null)
      toast.success(selection ? 'Shift assigned' : 'Shift removed')
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Could not update shift'))
    }
  }

  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">Shift</dt>
      <dd className="mt-1 space-y-2 text-sm">
        {editing ? (
          <>
            <SelectMenu
              ariaLabel="Employee shift"
              value={selection}
              options={options}
              onChange={setSelection}
              disabled={shifts.isPending || shifts.isError || save.isPending}
              className="w-full min-w-0!"
            />
            {shifts.isError ? (
              <button
                type="button"
                className="text-xs underline"
                onClick={() => void shifts.refetch()}
              >
                Retry loading shifts
              </button>
            ) : shifts.data?.length === 0 ? (
              <p className="text-xs text-muted">Create an active shift in Attendance → Shifts.</p>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <button
                type="button"
                disabled={
                  selection === current || save.isPending || shifts.isPending || shifts.isError
                }
                onClick={() => void submit()}
                className="rounded-md bg-ink px-2.5 py-1.5 font-medium text-panel disabled:opacity-50"
              >
                {save.isPending ? 'Saving…' : 'Save shift'}
              </button>
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => setSelection(null)}
                className="text-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            {user.shift ? (
              <div className="font-medium text-ink">
                {user.shift.name}
                <span className="mt-0.5 block text-xs font-normal tabular-nums text-muted">
                  {user.shift.startTime}–{user.shift.endTime}
                </span>
              </div>
            ) : (
              <p className="text-muted">No shift assigned</p>
            )}
            {user.role !== 'CLIENT' && (
              <button
                data-manage="employees"
                type="button"
                className="text-xs font-medium text-ink underline underline-offset-2"
                onClick={() => setSelection(current)}
              >
                {user.shift ? 'Change shift' : 'Assign shift'}
              </button>
            )}
          </>
        )}
      </dd>
    </div>
  )
}
