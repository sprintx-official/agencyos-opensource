import { SelectMenu } from '@/shared/components/select-menu'
import { Modal } from '@/shared/components/modal'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useApplyLeave, useMyLeaveBalance } from '../api'
import type { AttendanceLeaveReason, LeaveHalf, LeaveKind } from '../types'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'
import { LEAVE_KIND_DAYS, LEAVE_TYPES } from '@agencyos/types'
import { usePolicy } from '@/shared/hooks/use-policy'
import { addMinutes } from '@/features/attendance/components/mark-leave-form'
import { formatMinutes } from '@/features/attendance/components/monthly-attendance-helpers'

interface Props {
  open: boolean
  onClose: () => void
}

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function daysInclusive(start: string, end: string): number {
  const s = new Date(start + 'T00:00:00').getTime()
  const e = new Date(end + 'T00:00:00').getTime()
  return Math.round((e - s) / 86_400_000) + 1
}

export function ApplyLeaveModal({ open, onClose }: Props) {
  const apply = useApplyLeave()
  const rules = usePolicy()
  const shortStartDefault = rules.defaultShiftStart
  const shortEndDefault = addMinutes(shortStartDefault, rules.shortLeaveMaxMinutes)

  const [type, setType] = useState<AttendanceLeaveReason>(rules.enabledLeaveTypes[0])
  const [kind, setKind] = useState<LeaveKind>('FULL_DAY')
  const [half, setHalf] = useState<LeaveHalf>('FIRST')
  const [startDate, setStartDate] = useState(todayStr())
  const [endDate, setEndDate] = useState(todayStr())
  const [shortStart, setShortStart] = useState(shortStartDefault)
  const [shortEnd, setShortEnd] = useState(shortEndDefault)
  const [reason, setReason] = useState('')
  const { data: balance } = useMyLeaveBalance(startDate, open && !!startDate)

  useEffect(() => {
    if (kind !== 'FULL_DAY' && endDate !== startDate) setEndDate(startDate)
  }, [kind, startDate, endDate])

  useEffect(() => {
    if (!open) {
      setType(rules.enabledLeaveTypes[0])
      setKind('FULL_DAY')
      setHalf('FIRST')
      setStartDate(todayStr())
      setEndDate(todayStr())
      setShortStart(shortStartDefault)
      setShortEnd(shortEndDefault)
      setReason('')
    }
  }, [open, rules.enabledLeaveTypes, shortStartDefault, shortEndDefault])

  const days = useMemo(() => {
    if (kind !== 'FULL_DAY') return LEAVE_KIND_DAYS[kind]
    return daysInclusive(startDate, endDate)
  }, [kind, startDate, endDate])

  const typeOptions = LEAVE_TYPES.filter((t) => rules.enabledLeaveTypes.includes(t)).map((t) => {
    const b = balance?.buckets.find((x) => x.type === t)
    return {
      value: t,
      label: b ? `${LEAVE_TYPE_LABELS[t]} — ${b.remaining} left` : LEAVE_TYPE_LABELS[t],
    }
  })
  const bucket = balance?.buckets.find((b) => b.type === type)
  const remaining = bucket?.remaining ?? 0
  const fullDayUnpaid = kind === 'FULL_DAY' && !!bucket && remaining < days

  const endBeforeStart = kind === 'FULL_DAY' && endDate < startDate

  const shortUsed = balance?.shortLeavesUsedThisMonth ?? 0
  const shortLimit = balance?.shortLeaveMonthlyLimit ?? rules.shortLeaveMonthlyLimit
  const shortQuotaExceeded = shortUsed >= shortLimit

  if (!open) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (endBeforeStart) {
      toast.error("End date can't be before the start date")
      return
    }
    if (!reason.trim()) {
      toast.error('Reason is required')
      return
    }
    try {
      await apply.mutateAsync({
        type: kind === 'FULL_DAY' ? type : undefined,
        kind,
        half: kind === 'HALF_DAY' ? half : undefined,
        startDate,
        endDate: kind === 'FULL_DAY' ? endDate : startDate,
        shortStart: kind === 'SHORT' ? shortStart : undefined,
        shortEnd: kind === 'SHORT' ? shortEnd : undefined,
        reason: reason.trim(),
      })
      toast.success('Leave request submitted')
      onClose()
    } catch (err) {
      const msg = extractErrorMessage(err, 'Apply failed')
      toast.error(msg)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Apply for leave"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-xl border border-border bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3
            className="text-lg text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Apply for leave
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink text-lg leading-none px-2 py-1 rounded hover:bg-warm cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Kind</label>
            <div className="inline-flex gap-0.5 rounded-lg bg-warm p-1">
              {(['FULL_DAY', 'HALF_DAY', 'SHORT'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition cursor-pointer ${kind === k ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
                >
                  {k === 'FULL_DAY' ? 'Full day' : k === 'HALF_DAY' ? 'Half day' : 'Short'}
                </button>
              ))}
            </div>
          </div>

          {kind === 'FULL_DAY' && (
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Type</label>
              <SelectMenu
                ariaLabel="Type"
                value={type}
                options={typeOptions}
                onChange={setType}
                className="w-full"
              />
            </div>
          )}

          {kind === 'HALF_DAY' && (
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Which half?</label>
              <div className="inline-flex gap-0.5 rounded-lg bg-warm p-1">
                {(['FIRST', 'SECOND'] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHalf(h)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition cursor-pointer ${half === h ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
                  >
                    {h === 'FIRST' ? 'First half' : 'Second half'}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                {kind === 'FULL_DAY' ? 'Start date' : 'Date'}
              </label>
              <DateInput
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border border-border rounded px-3 py-2 text-sm"
              />
            </div>
            {kind === 'FULL_DAY' && (
              <div>
                <label className="block text-xs font-medium text-muted mb-1">End date</label>
                <DateInput
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  aria-invalid={endBeforeStart}
                  className={`w-full border rounded px-3 py-2 text-sm ${endBeforeStart ? 'border-destructive' : 'border-border'}`}
                />
              </div>
            )}
          </div>

          {endBeforeStart && (
            <p className="text-xs text-tag-red-text">
              End date can&apos;t be before the start date.
            </p>
          )}

          {kind === 'SHORT' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Start time</label>
                <input
                  type="time"
                  value={shortStart}
                  onChange={(e) => setShortStart(e.target.value)}
                  className="w-full border border-border rounded px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">
                  End time (≤{formatMinutes(rules.shortLeaveMaxMinutes)})
                </label>
                <input
                  type="time"
                  value={shortEnd}
                  onChange={(e) => setShortEnd(e.target.value)}
                  className="w-full border border-border rounded px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-muted mb-1">Reason</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={500}
              className="w-full border border-border rounded px-3 py-2 text-sm"
              required
            />
          </div>

          {kind === 'FULL_DAY' && fullDayUnpaid && (
            <div className="rounded-md bg-tag-amber/20 border border-tag-amber px-3 py-2 text-xs text-tag-amber-text">
              You have {remaining} {LEAVE_TYPE_LABELS[type]} day{remaining === 1 ? '' : 's'}{' '}
              remaining. This request is {days} day{days === 1 ? '' : 's'} — it will be marked
              UNPAID.
            </div>
          )}

          {kind === 'HALF_DAY' && (
            <div className="rounded-md bg-tag-blue/15 border border-tag-blue px-3 py-2 text-xs text-tag-blue-text">
              HR will pick which leave bucket (Sick / Casual / Annual / Other) this half-day is
              deducted from at approval time.
            </div>
          )}

          {kind === 'SHORT' && !shortQuotaExceeded && (
            <div className="rounded-md bg-tag-blue/15 border border-tag-blue px-3 py-2 text-xs text-tag-blue-text">
              Short leaves used this month: {shortUsed} / {shortLimit}. Short leaves don&apos;t
              deduct from any bucket.
            </div>
          )}

          {kind === 'SHORT' && shortQuotaExceeded && (
            <div className="rounded-md bg-tag-amber/20 border border-tag-amber px-3 py-2 text-xs text-tag-amber-text">
              You&apos;ve already used {shortUsed} / {shortLimit} short leaves this month. This
              request will be auto-converted to a HALF-DAY leave; HR will pick which bucket it
              deducts from.
            </div>
          )}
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
            disabled={apply.isPending || endBeforeStart}
            className="text-sm bg-ink text-white px-4 py-1.5 rounded hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {apply.isPending ? 'Submitting…' : 'Submit'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
