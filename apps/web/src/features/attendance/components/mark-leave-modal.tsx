import { SelectMenu } from '@/shared/components/select-menu'
import { Modal } from '@/shared/components/modal'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { X } from 'lucide-react'
import { extractErrorMessage } from '@/shared/lib/api'
import { useApprovedLeaveForDate, useCreateApprovedLeave, useUpdateApprovedLeave } from '../api'
import type { AttendanceLeaveReason } from '../types'
import {
  initialMarkLeaveForm,
  toAdminApprovedLeaveInput,
  type MarkLeaveFormState,
} from './mark-leave-form'
import { LEAVE_TYPES, LEAVE_TYPE_LABELS } from '@agencyos/types'
import { usePolicy } from '@/shared/hooks/use-policy'
import { formatMinutes } from './monthly-attendance-helpers'

interface Props {
  userId: string
  userName: string
  date: string
  currentReason?: AttendanceLeaveReason | null
  currentNote?: string | null
  onClose: () => void
}

const HALF_OPTIONS = [
  { value: 'FIRST', label: 'First half' },
  { value: 'SECOND', label: 'Second half' },
] as const

const KINDS = [
  { value: 'FULL_DAY', label: 'Full day' },
  { value: 'HALF_DAY', label: 'Half day' },
  { value: 'SHORT', label: 'Short' },
] as const

function prettyDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted"
    >
      {children}
    </label>
  )
}

export function MarkLeaveModal({
  userId,
  userName,
  date,
  currentReason,
  currentNote,
  onClose,
}: Props) {
  const rules = usePolicy()
  const approved = useApprovedLeaveForDate(userId, date)
  const createApproved = useCreateApprovedLeave()
  const updateApproved = useUpdateApprovedLeave()
  const [form, setForm] = useState(() =>
    initialMarkLeaveForm(date, undefined, currentReason, currentNote, rules),
  )
  const initializedKey = useRef('')
  const existing = approved.data ?? null
  const isEdit = existing !== null
  const isSaving = createApproved.isPending || updateApproved.isPending

  useEffect(() => {
    if (approved.isLoading) return
    const key = existing?.id ?? `new:${userId}:${date}`
    if (initializedKey.current === key) return
    initializedKey.current = key
    setForm(initialMarkLeaveForm(date, existing ?? undefined, currentReason, currentNote, rules))
  }, [approved.isLoading, currentNote, currentReason, date, existing, userId, rules])

  useEffect(() => {
    if (!approved.error) return
    toast.error(extractErrorMessage(approved.error, 'Failed to load existing leave'))
  }, [approved.error])

  const patchForm = (patch: Partial<MarkLeaveFormState>) => {
    setForm((value) => ({ ...value, ...patch }))
  }

  const submit = () => {
    if (!form.reason.trim()) {
      toast.error('Reason is required')
      return
    }
    const body = toAdminApprovedLeaveInput(userId, form)
    const callbacks = {
      onSuccess: () => {
        toast.success(isEdit ? 'Leave updated' : 'Leave approved')
        onClose()
      },
      onError: (error: unknown) => {
        toast.error(extractErrorMessage(error, 'Failed to save leave'))
      },
    }
    if (existing) updateApproved.mutate({ id: existing.id, body }, callbacks)
    else createApproved.mutate(body, callbacks)
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabelledBy="mark-leave-modal-heading"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4"
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-white p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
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
            id="mark-leave-modal-heading"
            className="text-2xl font-medium text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {isEdit ? 'Update leave' : 'Mark as leave'}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {userName} · {prettyDate(date)}
          </p>
        </div>

        <fieldset className="mt-5" disabled={approved.isLoading || isSaving}>
          <legend className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
            Kind
          </legend>
          <div className="inline-flex rounded-xl bg-warm p-1">
            {KINDS.map((kind) => (
              <button
                key={kind.value}
                type="button"
                onClick={() =>
                  patchForm({
                    kind: kind.value,
                    endDate: kind.value === 'FULL_DAY' ? form.endDate : form.startDate,
                  })
                }
                className={`cursor-pointer rounded-lg px-4 py-2 text-sm transition ${
                  form.kind === kind.value
                    ? 'bg-white font-medium text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {kind.label}
              </button>
            ))}
          </div>

          <div className="mt-4">
            <FieldLabel htmlFor="leave-type">
              {form.kind === 'SHORT' ? 'Leave type (used only if converted to Half day)' : 'Type'}
            </FieldLabel>
            <SelectMenu
              id="leave-type"
              ariaLabel="Type"
              value={form.type}
              options={LEAVE_TYPES.filter(
                (type) => rules.enabledLeaveTypes.includes(type) || type === existing?.type,
              ).map((type) => ({ value: type, label: LEAVE_TYPE_LABELS[type] }))}
              onChange={(v) => patchForm({ type: v })}
              className="w-full"
            />
          </div>

          {form.kind === 'FULL_DAY' ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="leave-start-date">Start date</FieldLabel>
                <DateInput
                  id="leave-start-date"
                  type="date"
                  value={form.startDate}
                  onChange={(event) => patchForm({ startDate: event.target.value })}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-tag-blue-text"
                />
              </div>
              <div>
                <FieldLabel htmlFor="leave-end-date">End date</FieldLabel>
                <DateInput
                  id="leave-end-date"
                  type="date"
                  value={form.endDate}
                  min={form.startDate}
                  onChange={(event) => patchForm({ endDate: event.target.value })}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-tag-blue-text"
                />
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <FieldLabel htmlFor="leave-date">Date</FieldLabel>
              <DateInput
                id="leave-date"
                type="date"
                value={form.startDate}
                onChange={(event) =>
                  patchForm({ startDate: event.target.value, endDate: event.target.value })
                }
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-tag-blue-text"
              />
            </div>
          )}

          {form.kind === 'HALF_DAY' && (
            <div className="mt-4">
              <FieldLabel htmlFor="leave-half">Half</FieldLabel>
              <SelectMenu
                id="leave-half"
                ariaLabel="Half"
                value={form.half}
                options={HALF_OPTIONS}
                onChange={(v) => patchForm({ half: v })}
                className="w-full"
              />
            </div>
          )}

          {form.kind === 'SHORT' && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="leave-short-start">Start time</FieldLabel>
                <input
                  id="leave-short-start"
                  type="time"
                  value={form.shortStart}
                  onChange={(event) => patchForm({ shortStart: event.target.value })}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-tag-blue-text"
                />
              </div>
              <div>
                <FieldLabel htmlFor="leave-short-end">End time</FieldLabel>
                <input
                  id="leave-short-end"
                  type="time"
                  value={form.shortEnd}
                  onChange={(event) => patchForm({ shortEnd: event.target.value })}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-tag-blue-text"
                />
              </div>
              <p className="text-xs text-muted sm:col-span-2">
                Maximum {formatMinutes(rules.shortLeaveMaxMinutes)}.
              </p>
            </div>
          )}

          <div className="mt-4">
            <FieldLabel htmlFor="leave-reason">Reason</FieldLabel>
            <textarea
              id="leave-reason"
              value={form.reason}
              onChange={(event) => patchForm({ reason: event.target.value.slice(0, 500) })}
              rows={3}
              placeholder="Flu, family commitment, etc."
              className="w-full resize-none rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-tag-blue-text"
            />
            <div className="mt-1 text-right text-[11px] text-muted">{form.reason.length}/500</div>
          </div>
        </fieldset>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 cursor-pointer items-center rounded-full border border-border bg-transparent px-4 text-sm font-medium text-ink transition hover:bg-warm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={approved.isLoading || approved.isError || isSaving || !form.reason.trim()}
            className="inline-flex h-10 cursor-pointer items-center rounded-full bg-ink px-5 text-sm font-medium text-surface transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isSaving ? 'Saving…' : isEdit ? 'Update leave' : 'Mark as leave'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
