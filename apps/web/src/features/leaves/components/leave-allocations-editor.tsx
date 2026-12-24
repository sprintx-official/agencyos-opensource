import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { extractErrorMessage } from '@/shared/lib/api'
import { todayDateOnly } from '@/shared/lib/date-only'
import { useState } from 'react'
import { toast } from 'sonner'
import { useAnniversaryLeaveAllocations, useUpsertAnniversaryLeaveAllocation } from '../api'
import type { AttendanceLeaveReason } from '../types'
import { leavePeriodLabel } from './leaves-helpers'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'

export function LeaveAllocationsEditor({
  userId,
  onSetJoiningDate,
}: {
  userId: string
  onSetJoiningDate?: () => void
}) {
  const [asOf, setAsOf] = useState(todayDateOnly)
  const { data: period, error } = useAnniversaryLeaveAllocations(
    onSetJoiningDate ? null : userId,
    asOf,
  )
  const save = useUpsertAnniversaryLeaveAllocation()

  async function handleSave(type: AttendanceLeaveReason, totalDays: number, used?: number | null) {
    if (!period) return
    try {
      await save.mutateAsync({ userId, periodStart: period.periodStart, type, totalDays, used })
      toast.success('Saved')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Save failed'))
    }
  }

  if (onSetJoiningDate) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
        <p>Set the employee’s joining date to start their anniversary leave period.</p>
        <button
          type="button"
          onClick={onSetJoiningDate}
          className="rounded-lg border border-border px-3 py-1.5 font-medium text-ink hover:bg-warm"
        >
          Go to Overview
        </button>
      </div>
    )
  }

  return (
    <div>
      <label className="mb-4 flex w-fit flex-wrap items-center gap-2 text-sm text-muted">
        Date in the leave period
        <DateInput
          type="date"
          value={asOf}
          onChange={(event) => setAsOf(event.target.value)}
          className="rounded border border-border bg-surface px-2 py-1.5 text-sm text-ink"
        />
      </label>
      {period && (
        <p className="mb-3 text-sm text-muted">
          {leavePeriodLabel(period)}
          {!period.active && ' · Staging opening balances'}
        </p>
      )}
      {error ? (
        <p role="alert" className="p-4 text-sm text-muted">
          {extractErrorMessage(error, 'Could not load leave allocations')}
        </p>
      ) : !asOf ? (
        <p className="p-4 text-sm text-muted">Choose a date in the leave period.</p>
      ) : !period ? (
        <div className="bg-white border border-border rounded-lg p-8 text-center text-muted text-sm">
          Loading…
        </div>
      ) : (
        <div className="bg-white border border-border rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left bg-surface">
                <th className="py-2 px-4 font-medium text-muted">Type</th>
                <th className="py-2 px-4 font-medium text-muted text-right">Total days</th>
                <th className="py-2 px-4 font-medium text-muted text-right">Used</th>
                <th className="py-2 px-4 font-medium text-muted text-right">Remaining</th>
                <th className="py-2 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {period.allocations.map((r) => (
                <AllocationRow
                  key={`${userId}-${period.periodStart}-${r.type}-${r.totalDays}-${r.used}`}
                  type={r.type}
                  totalDays={r.totalDays}
                  used={r.used}
                  remaining={r.remaining}
                  onSave={handleSave}
                  allocated={!!r.id}
                  saving={save.isPending && save.variables?.type === r.type}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function AllocationRow({
  type,
  totalDays,
  used,
  remaining,
  onSave,
  allocated,
  saving,
}: {
  type: AttendanceLeaveReason
  totalDays: number
  used: number
  remaining: number
  onSave: (type: AttendanceLeaveReason, totalDays: number, used?: number | null) => void
  allocated: boolean
  saving: boolean
}) {
  const [value, setValue] = useState(String(totalDays))
  const [usedValue, setUsedValue] = useState(String(used))
  const total = Number(value)
  const nextUsed = usedValue === '' ? null : Number(usedValue)
  const valid =
    value !== '' &&
    total >= 0 &&
    total <= 365 &&
    (nextUsed === null || (nextUsed >= 0 && nextUsed <= 365))

  return (
    <tr data-manage-value="leave" className="border-b border-border last:border-b-0">
      <td className="py-2 px-4 text-ink">
        {LEAVE_TYPE_LABELS[type]}
        {!allocated && <span className="ml-2 text-xs text-muted">Not set</span>}
      </td>
      <td className="py-2 px-4 text-right">
        <input
          aria-label={`${LEAVE_TYPE_LABELS[type]} total days`}
          type="number"
          step="0.25"
          min="0"
          max="365"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={saving}
          className="w-20 text-right border border-border rounded px-2 py-1 text-sm tabular-nums disabled:opacity-50"
        />
      </td>
      <td className="py-2 px-4 text-right">
        <input
          type="number"
          step="0.25"
          min="0"
          max="365"
          aria-label={`${LEAVE_TYPE_LABELS[type]} used days`}
          value={usedValue}
          onChange={(e) => setUsedValue(e.target.value)}
          disabled={saving}
          className="w-20 text-right border border-border rounded px-2 py-1 text-sm tabular-nums disabled:opacity-50"
        />
      </td>
      <td className="py-2 px-4 text-right text-muted tabular-nums">{remaining}</td>
      <td className="py-2 px-4 text-right">
        <button
          data-manage="leave"
          type="button"
          onClick={() => onSave(type, total, nextUsed === used ? undefined : nextUsed)}
          disabled={saving || !valid}
          className="text-xs bg-ink text-white px-3 py-1 rounded hover:opacity-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </td>
    </tr>
  )
}
