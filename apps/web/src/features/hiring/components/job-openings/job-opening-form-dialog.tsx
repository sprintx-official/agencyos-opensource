import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { extractErrorMessage } from '@/shared/lib/api'
import { usePositions, useCreateJobOpening, useUpdateJobOpening } from '../../api'
import type { JobOpeningDTO, JobOpeningStatus } from '../../types'
import { DialogFooter, DialogHeader } from '../dialog-chrome'
import { SelectMenu } from '@/shared/components/select-menu'

const STATUS_OPTIONS: { value: JobOpeningStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'CLOSED', label: 'Closed' },
]

interface Props {
  open: boolean
  onClose: () => void
  jobOpening?: JobOpeningDTO | null
}

export function JobOpeningFormDialog({ open, ...props }: Props) {
  if (!open) return null
  return <JobOpeningFormDialogBody key={props.jobOpening?.id ?? 'new'} {...props} />
}

function JobOpeningFormDialogBody({ onClose, jobOpening }: Omit<Props, 'open'>) {
  const isEdit = !!jobOpening
  const { data: activePositions } = usePositions({ status: 'ACTIVE' })
  const create = useCreateJobOpening()
  const update = useUpdateJobOpening()

  const [positionId, setPositionId] = useState(jobOpening?.positionId ?? '')
  const [jobCode, setJobCode] = useState('')
  const [quantity, setQuantity] = useState(jobOpening?.quantity?.toString() ?? '1')
  const [deadline, setDeadline] = useState(
    jobOpening?.deadline ? jobOpening.deadline.slice(0, 10) : '',
  )
  const [description, setDescription] = useState(jobOpening?.description ?? '')
  const [requirements, setRequirements] = useState(jobOpening?.requirements ?? '')
  const [salaryRange, setSalaryRange] = useState(jobOpening?.salaryRange ?? '')
  const [status, setStatus] = useState<JobOpeningStatus>(jobOpening?.status ?? 'ACTIVE')
  const [positionError, setPositionError] = useState<string | null>(null)

  // Keep the opening's current position selectable in edit mode even if it went inactive.
  const positionOptions = useMemo(() => {
    const opts = (activePositions ?? []).map((p) => ({ value: p.id, label: p.title }))
    if (jobOpening?.positionId && !opts.some((o) => o.value === jobOpening.positionId)) {
      opts.unshift({
        value: jobOpening.positionId,
        label: `${jobOpening.positionTitle ?? 'Position'} (inactive)`,
      })
    }
    return opts
  }, [activePositions, jobOpening])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!positionId) {
      setPositionError('Position is required')
      return
    }
    const body = {
      positionId,
      jobCode: jobCode.trim() || undefined,
      quantity: quantity ? Number(quantity) : 1,
      deadline: deadline || null,
      description: description.trim() || null,
      requirements: requirements.trim() || null,
      salaryRange: salaryRange.trim() || null,
      status,
    }
    try {
      if (isEdit) {
        const { jobCode: _omit, ...patch } = body
        await update.mutateAsync({ id: jobOpening.id, body: patch })
        toast.success('Job opening updated')
      } else {
        await create.mutateAsync(body)
        toast.success('Job opening created')
      }
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, isEdit ? 'Update failed' : 'Create failed'))
    }
  }

  const saving = create.isPending || update.isPending

  return (
    <Modal open onClose={onClose}>
      <div className="bg-white rounded-2xl border border-border shadow-lg w-full max-w-lg mx-4 sm:mx-0 max-h-[85vh] overflow-y-auto modal-panel">
        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <DialogHeader
              title={isEdit ? 'Edit Job Opening' : 'Add New Job Opening'}
              onClose={onClose}
            />

            {isEdit && jobOpening.jobCode && (
              <div>
                <label className={labelClass}>Job Code</label>
                <div className="text-sm font-medium text-ink tabular-nums px-3.5 py-2.5 bg-surface border border-border rounded-lg">
                  {jobOpening.jobCode}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>
                  Position <span className="text-muted">*</span>
                </label>
                <SelectMenu
                  value={positionId}
                  options={positionOptions}
                  onChange={(v) => {
                    setPositionId(v)
                    if (positionError) setPositionError(null)
                  }}
                  ariaLabel="Position"
                  disabled={positionOptions.length === 0}
                  invalid={!!positionError}
                  className="w-full"
                  placeholder={
                    positionOptions.length === 0
                      ? 'No active positions — create one first'
                      : 'Select a position'
                  }
                />
                {positionError && <p className="text-xs text-red-500 mt-1">{positionError}</p>}
              </div>
              <div>
                <label className={labelClass}>Quantity</label>
                <input
                  type="number"
                  min={1}
                  className={inputClass}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
            </div>

            {!isEdit && (
              <div>
                <label className={labelClass}>Job Code (Optional)</label>
                <input
                  className={`${inputClass} tabular-nums`}
                  value={jobCode}
                  onChange={(e) => setJobCode(e.target.value.toUpperCase())}
                  placeholder="Leave empty to auto-generate"
                />
                <p className="text-xs text-muted mt-1">
                  Auto-generated as JO-{new Date().getFullYear()}-XXX if left empty. Uppercase
                  letters, numbers, and hyphens only.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Deadline</label>
                <DateInput
                  type="date"
                  className={inputClass}
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
              <div>
                <label className={labelClass}>Status</label>
                <SelectMenu
                  value={status}
                  options={STATUS_OPTIONS}
                  onChange={setStatus}
                  ariaLabel="Status"
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Salary Range</label>
              <input
                className={inputClass}
                value={salaryRange}
                onChange={(e) => setSalaryRange(e.target.value)}
                placeholder="e.g. 150k–200k PKR / month"
              />
            </div>

            <div>
              <label className={labelClass}>Description</label>
              <textarea
                className={`${inputClass} min-h-20 resize-y`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Role overview…"
              />
            </div>

            <div>
              <label className={labelClass}>Requirements</label>
              <textarea
                className={`${inputClass} min-h-20 resize-y`}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder="Skills, experience, qualifications…"
              />
            </div>
          </div>

          <DialogFooter
            onClose={onClose}
            saving={saving}
            submitLabel={isEdit ? 'Save Changes' : 'Add Job Opening'}
          />
        </form>
      </div>
    </Modal>
  )
}
