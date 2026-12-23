import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { extractErrorMessage } from '@/shared/lib/api'
import { useCreatePosition, useUpdatePosition } from '../../api'
import type { PositionDTO, PositionStatus } from '../../types'
import { DialogFooter, DialogHeader } from '../dialog-chrome'
import { SelectMenu } from '@/shared/components/select-menu'

interface Props {
  open: boolean
  onClose: () => void
  position?: PositionDTO | null
}

const STATUSES: { value: PositionStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
]

export function PositionFormDialog({ open, ...props }: Props) {
  if (!open) return null
  return <PositionFormDialogBody key={props.position?.id ?? 'new'} {...props} />
}

function PositionFormDialogBody({ onClose, position }: Omit<Props, 'open'>) {
  const isEdit = !!position
  const create = useCreatePosition()
  const update = useUpdatePosition()

  const [title, setTitle] = useState(position?.title ?? '')
  const [description, setDescription] = useState(position?.description ?? '')
  const [department, setDepartment] = useState(position?.department ?? '')
  const [location, setLocation] = useState(position?.location ?? '')
  const [status, setStatus] = useState<PositionStatus>(position?.status ?? 'ACTIVE')
  const [titleError, setTitleError] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setTitleError(true)
      return
    }
    const body = {
      title: title.trim(),
      description: description.trim() || null,
      department: department.trim() || null,
      location: location.trim() || null,
      status,
    }
    try {
      if (isEdit) {
        await update.mutateAsync({ id: position.id, body })
        toast.success('Position updated')
      } else {
        await create.mutateAsync(body)
        toast.success('Position created')
      }
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, isEdit ? 'Update failed' : 'Create failed'))
    }
  }

  const saving = create.isPending || update.isPending

  return (
    <Modal open onClose={onClose}>
      <div className="bg-white rounded-2xl border border-border shadow-lg w-full max-w-md mx-4 sm:mx-0 modal-panel">
        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <DialogHeader title={isEdit ? 'Edit Position' : 'Add New Position'} onClose={onClose} />

            <div>
              <label className={labelClass}>
                Title <span className="text-muted">*</span>
              </label>
              <input
                className={`${inputClass} ${titleError ? 'border-red-400 focus:ring-red-300' : ''}`}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (titleError) setTitleError(false)
                }}
                placeholder="e.g. Senior Frontend Engineer"
                aria-invalid={titleError}
              />
              {titleError && <p className="mt-1 text-xs text-red-500">Title is required</p>}
            </div>

            <div>
              <label className={labelClass}>Description</label>
              <textarea
                className={`${inputClass} min-h-20 resize-y`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description…"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Department</label>
                <input
                  className={inputClass}
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Engineering"
                />
              </div>
              <div>
                <label className={labelClass}>Location</label>
                <input
                  className={inputClass}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Remote"
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>
                Status <span className="text-muted">*</span>
              </label>
              <SelectMenu
                value={status}
                options={STATUSES}
                onChange={setStatus}
                ariaLabel="Status"
              />
            </div>
          </div>

          <DialogFooter
            onClose={onClose}
            saving={saving}
            submitLabel={isEdit ? 'Save Changes' : 'Add Position'}
          />
        </form>
      </div>
    </Modal>
  )
}
