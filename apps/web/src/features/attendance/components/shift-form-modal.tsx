import { Modal } from '@/shared/components/modal'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { X } from 'lucide-react'
import { extractErrorMessage } from '@/shared/lib/api'
import { useCreateShift, useUpdateShift } from '../hooks/use-shifts'
import type { Shift } from '../types'
import { TimePicker } from './time-picker'
import { usePolicy } from '@/shared/hooks/use-policy'
import type { Policy } from '@agencyos/validation'

interface Props {
  open: boolean
  shift?: Shift
  onClose: () => void
}

interface FormState {
  name: string
  startTime: string
  endTime: string
  graceMinutes: number | null
  workingDays: number[]
  isActive: boolean
}

interface FormErrors {
  name?: string
  endTime?: string
  workingDays?: string
  graceMinutes?: string
}

const DAY_LABELS: { value: number; short: string; long: string }[] = [
  { value: 1, short: 'Mon', long: 'Monday' },
  { value: 2, short: 'Tue', long: 'Tuesday' },
  { value: 3, short: 'Wed', long: 'Wednesday' },
  { value: 4, short: 'Thu', long: 'Thursday' },
  { value: 5, short: 'Fri', long: 'Friday' },
  { value: 6, short: 'Sat', long: 'Saturday' },
  { value: 7, short: 'Sun', long: 'Sunday' },
]

function defaultForm(rules: Policy, shift?: Shift): FormState {
  if (shift) {
    return {
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
      graceMinutes: shift.graceMinutes,
      workingDays: [...shift.workingDays].sort((a, b) => a - b),
      isActive: shift.isActive,
    }
  }
  return {
    name: '',
    startTime: rules.defaultShiftStart,
    endTime: rules.defaultShiftEnd,
    graceMinutes: null,
    workingDays: rules.workingDays,
    isActive: true,
  }
}

export function ShiftFormModal({ open, shift, onClose }: Props) {
  const isEdit = Boolean(shift)
  const rules = usePolicy()
  const createShift = useCreateShift()
  const updateShift = useUpdateShift()
  const [form, setForm] = useState<FormState>(() => defaultForm(rules, shift))
  const [errors, setErrors] = useState<FormErrors>({})

  useEffect(() => {
    if (open) {
      setForm(defaultForm(rules, shift))
      setErrors({})
    }
  }, [open, shift, rules])

  const isBusy = createShift.isPending || updateShift.isPending

  const validate = useMemo(
    () =>
      (state: FormState): FormErrors => {
        const next: FormErrors = {}
        const name = state.name.trim()
        if (!name) next.name = 'Name is required'
        else if (name.length > 60) next.name = 'Name must be 60 characters or fewer'
        if (state.endTime <= state.startTime) {
          next.endTime = 'End time must be after start time'
        }
        if (state.workingDays.length === 0) {
          next.workingDays = 'Select at least one working day'
        }
        if (
          state.graceMinutes !== null &&
          (!Number.isInteger(state.graceMinutes) ||
            state.graceMinutes < 0 ||
            state.graceMinutes > 120)
        ) {
          next.graceMinutes = 'Grace must be between 0 and 120'
        }
        return next
      },
    [],
  )

  function toggleDay(day: number) {
    setForm((prev) => {
      const has = prev.workingDays.includes(day)
      const nextDays = has
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day].sort((a, b) => a - b)
      return { ...prev, workingDays: nextDays }
    })
  }

  function submit() {
    const validationErrors = validate(form)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    const body = {
      name: form.name.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      graceMinutes: form.graceMinutes,
      workingDays: form.workingDays,
      isActive: form.isActive,
    }

    if (isEdit && shift) {
      updateShift.mutate(
        { id: shift.id, body },
        {
          onSuccess: () => {
            toast.success('Shift updated')
            onClose()
          },
          onError: (err) => toast.error(extractErrorMessage(err, 'Failed to update shift')),
        },
      )
    } else {
      createShift.mutate(body, {
        onSuccess: () => {
          toast.success('Shift created')
          onClose()
        },
        onError: (err) => toast.error(extractErrorMessage(err, 'Failed to create shift')),
      })
    }
  }

  if (!open) return null

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabelledBy="shift-form-heading"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-0 top-0 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-warm"
          >
            <X className="h-4 w-4" />
          </button>
          <h2
            id="shift-form-heading"
            className="text-2xl font-medium text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {isEdit ? 'Edit shift' : 'New shift'}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Define the working window, grace period, and active days.
          </p>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="shift-name"
              className="block text-xs font-medium uppercase tracking-wide text-muted mb-1.5"
            >
              Name
            </label>
            <input
              id="shift-name"
              type="text"
              maxLength={60}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Builder Day"
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-tag-blue-text"
            />
            {errors.name && <p className="mt-1 text-xs text-tag-red-text">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-medium uppercase tracking-wide text-muted mb-1.5">
                Start
              </span>
              <TimePicker
                value={form.startTime}
                onChange={(v) => setForm((p) => ({ ...p, startTime: v }))}
                ariaLabel="Shift start time"
              />
            </div>
            <div>
              <span className="block text-xs font-medium uppercase tracking-wide text-muted mb-1.5">
                End
              </span>
              <TimePicker
                value={form.endTime}
                onChange={(v) => setForm((p) => ({ ...p, endTime: v }))}
                ariaLabel="Shift end time"
              />
              {errors.endTime && <p className="mt-1 text-xs text-tag-red-text">{errors.endTime}</p>}
            </div>
          </div>

          <div>
            <label
              htmlFor="shift-grace"
              className="block text-xs font-medium uppercase tracking-wide text-muted mb-1.5"
            >
              Grace minutes
            </label>
            <input
              id="shift-grace"
              type="number"
              min={0}
              max={120}
              value={form.graceMinutes ?? ''}
              placeholder={String(rules.defaultGraceMinutes)}
              onChange={(e) => {
                const raw = e.target.value
                const num = raw === '' ? null : Number.parseInt(raw, 10)
                setForm((p) => ({ ...p, graceMinutes: Number.isNaN(num) ? null : num }))
              }}
              className="w-32 rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-tag-blue-text"
            />
            <p className="mt-1 text-xs text-muted">
              Leave blank to use the company rule ({rules.defaultGraceMinutes} minutes).
            </p>
            {errors.graceMinutes && (
              <p className="mt-1 text-xs text-tag-red-text">{errors.graceMinutes}</p>
            )}
          </div>

          <div>
            <span className="block text-xs font-medium uppercase tracking-wide text-muted mb-1.5">
              Working days
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DAY_LABELS.map((d) => {
                const active = form.workingDays.includes(d.value)
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => toggleDay(d.value)}
                    aria-pressed={active}
                    aria-label={d.long}
                    className={`inline-flex h-8 min-w-[44px] cursor-pointer items-center justify-center rounded-full px-3 text-xs font-medium transition ${
                      active
                        ? 'bg-ink text-surface'
                        : 'border border-border bg-white text-muted hover:bg-warm'
                    }`}
                  >
                    {d.short}
                  </button>
                )
              })}
            </div>
            {errors.workingDays && (
              <p className="mt-1 text-xs text-tag-red-text">{errors.workingDays}</p>
            )}
          </div>

          {isEdit && (
            <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 cursor-pointer accent-ink"
              />
              Active
            </label>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="inline-flex h-10 cursor-pointer items-center rounded-full border border-border bg-transparent px-4 text-sm font-medium text-ink transition hover:bg-warm disabled:cursor-not-allowed disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={isBusy}
            className="inline-flex h-10 cursor-pointer items-center rounded-full bg-ink px-5 text-sm font-medium text-surface transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isBusy ? 'Saving…' : isEdit ? 'Update' : 'Create'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
