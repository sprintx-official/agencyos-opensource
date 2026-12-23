import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { extractErrorMessage } from '@/shared/lib/api'
import { useEmployees } from '@/features/employees/api/employees'
import { useCreateLeaveDeduction } from '../api'
import type { AttendanceLeaveReason } from '../types'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'
import { LEAVE_TYPES } from '@agencyos/types'
import { usePolicy } from '@/shared/hooks/use-policy'

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

interface Props {
  onClose: () => void
  initialUserId?: string
}

export function CutLeaveModal({ onClose, initialUserId = '' }: Props) {
  const { data: employees } = useEmployees()
  const create = useCreateLeaveDeduction()
  const [userId, setUserId] = useState(initialUserId)
  const { enabledLeaveTypes } = usePolicy()
  const [type, setType] = useState<AttendanceLeaveReason>(
    enabledLeaveTypes.includes('ANNUAL') ? 'ANNUAL' : enabledLeaveTypes[0],
  )
  const typeOptions = LEAVE_TYPES.filter((value) => enabledLeaveTypes.includes(value)).map(
    (value) => ({ value, label: LEAVE_TYPE_LABELS[value] }),
  )
  const [days, setDays] = useState('1')
  const [date, setDate] = useState(todayStr())
  const [reason, setReason] = useState('')

  const employeeOptions = (employees ?? []).map((employee) => ({
    value: employee.userId,
    label: `${employee.user.firstName} ${employee.user.lastName}`,
  }))
  const dayCount = Number(days)
  const daysValid = dayCount > 0 && dayCount <= 30 && Number.isInteger(dayCount * 4)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return toast.error('Pick an employee')
    if (!daysValid) return toast.error('Days must be between 0.25 and 30, in steps of 0.25')
    if (!reason.trim()) return toast.error('A reason is required')
    try {
      await create.mutateAsync({ userId, type, days: dayCount, date, reason: reason.trim() })
      toast.success(`${dayCount} ${LEAVE_TYPE_LABELS[type]} leave cut from balance`)
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not cut leave'))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Cut leave from balance"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    >
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-xl border border-border bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border">
          <h3
            className="text-lg text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Cut leave from balance
          </h3>
          <p className="text-xs text-muted mt-1">
            Lowers the employee’s leave balance. No day is marked off in attendance.
          </p>
        </div>
        <div className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Employee</label>
            <SelectMenu
              ariaLabel="Employee"
              value={userId}
              options={employeeOptions}
              onChange={setUserId}
              placeholder="Select an employee…"
              searchable
              className="w-full"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Leave type</label>
              <SelectMenu
                ariaLabel="Leave type"
                value={type}
                options={typeOptions}
                onChange={setType}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Days</label>
              <input
                type="number"
                aria-label="Days"
                min={0.25}
                max={30}
                step={0.25}
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="w-full border border-border rounded px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Counts on date</label>
            <DateInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Reason</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="e.g. 3 short leaves in November"
              className="w-full border border-border rounded px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="px-5 py-3 border-t border-border flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted hover:text-ink px-3 py-1.5 rounded hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={create.isPending}
            className="text-sm bg-ink text-white px-4 py-1.5 rounded hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {create.isPending ? 'Saving…' : 'Cut leave'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
