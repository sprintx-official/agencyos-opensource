import { Modal } from '@/shared/components/modal'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createBlockerSchema, updateBlockerSchema } from '@agencyos/validation'
import { z } from 'zod'
import { useAuthStore } from '@/shared/lib/auth'
import { SelectMenu } from '@/shared/components/select-menu'
import { CreatableSelect } from '@/shared/components/creatable-select'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { useCreateBlocker, useEditBlocker } from '../hooks/use-blockers'
import type {
  BlockerInfo,
  UserInfo,
  ProjectOption,
  AccountRef,
  BlockerDeliverableOption,
} from '../types'

type CreateForm = z.infer<typeof createBlockerSchema>
type UpdateForm = z.infer<typeof updateBlockerSchema>

interface BlockerFormDialogProps {
  blocker: BlockerInfo | null
  users: UserInfo[]
  projects: ProjectOption[]
  accounts: AccountRef[]
  deliverables: BlockerDeliverableOption[]
  onClose: () => void
  lockedProjectId?: string
}

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
]

const NONE_OPTION = { value: '', label: 'None' }

export function BlockerFormDialog({
  blocker,
  users,
  projects,
  accounts,
  deliverables,
  onClose,
  lockedProjectId,
}: BlockerFormDialogProps) {
  const isEdit = !!blocker
  const isClient = useAuthStore((s) => s.user?.role === 'CLIENT')

  const createSchema = isClient
    ? createBlockerSchema.extend({ projectId: z.string().uuid('Project is required') })
    : createBlockerSchema.extend({
        assignedToId: z.string().uuid('Assignee is required'),
        accountId: z
          .string()
          .uuid('Account is required')
          .refine((accountId) => accounts.some((account) => account.id === accountId), {
            message: 'Account is required',
          }),
      })

  const initialProjectId = blocker?.projectId ?? lockedProjectId ?? ''
  const lockedProject =
    !isEdit && !!lockedProjectId ? projects.find((p) => p.id === lockedProjectId) : undefined
  const initialAccountId = blocker?.accountId ?? lockedProject?.accountId ?? ''

  const defaults: CreateForm = {
    title: blocker?.title ?? '',
    blockerFrom: blocker?.blockerFrom ?? '',
    description: blocker?.description ?? '',
    status: blocker?.status ?? 'PENDING',
    dueDate: blocker?.dueDate ? blocker.dueDate.slice(0, 10) : '',
    assignedToId: blocker?.assignedToId ?? '',
    projectId: initialProjectId,
    accountId: initialAccountId,
    deliverableId: blocker?.deliverableId ?? '',
  }

  const {
    register,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<CreateForm | UpdateForm>({
    resolver: zodResolver(isEdit ? updateBlockerSchema : createSchema),
    defaultValues: defaults,
  })

  const defaultsRef = useRef(defaults)
  defaultsRef.current = defaults

  useEffect(() => {
    reset(defaultsRef.current)
  }, [blocker?.id, reset])

  const handleDeliverableChange = (deliverableId: string) => {
    setValue('deliverableId', deliverableId, { shouldValidate: true })
    const match = deliverables.find((d) => d.id === deliverableId)
    if (match) {
      setValue('projectId', match.projectId, { shouldValidate: true })
      setValue('accountId', match.accountId, { shouldValidate: true })
    }
  }

  const handleProjectChange = (projectId: string) => {
    const selectedDeliverable = deliverables.find((d) => d.id === getValues('deliverableId'))
    if (selectedDeliverable && selectedDeliverable.projectId !== projectId) {
      setValue('deliverableId', '', { shouldValidate: true })
    }
    setValue('projectId', projectId, { shouldValidate: true })
    const match = projects.find((p) => p.id === projectId)
    if (match && accounts.some((a) => a.id === match.accountId)) {
      setValue('accountId', match.accountId, { shouldValidate: true })
    }
  }

  const handleAccountChange = (accountId: string) => {
    const selectedDeliverable = deliverables.find((d) => d.id === getValues('deliverableId'))
    if (selectedDeliverable && selectedDeliverable.accountId !== accountId) {
      setValue('deliverableId', '', { shouldValidate: true })
    }
    setValue('accountId', accountId, { shouldValidate: true })
  }

  const createMutation = useCreateBlocker(onClose)
  const updateMutation = useEditBlocker(blocker?.id, onClose)

  const onSubmit = (data: CreateForm | UpdateForm) => {
    if (isEdit) updateMutation.mutate(data as UpdateForm)
    else createMutation.mutate(data as CreateForm)
  }

  const saving = createMutation.isPending || updateMutation.isPending

  const errorText = (key: keyof CreateForm) => {
    const e = (errors as Record<string, { message?: string } | undefined>)[key]
    if (!e?.message) return null
    return <p className="text-xs text-tag-red-text mt-1">{e.message}</p>
  }

  const assigneeOptions = users
    .filter((u) => u.status === 'ACTIVE')
    .map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))
  const scopedDeliverables = lockedProjectId
    ? deliverables.filter((d) => d.projectId === lockedProjectId)
    : deliverables
  const deliverableOptions = [
    NONE_OPTION,
    ...scopedDeliverables.map((d) => ({ value: d.id, label: d.name, subtitle: d.projectName })),
  ]
  const projectOptions = [NONE_OPTION, ...projects.map((p) => ({ value: p.id, label: p.name }))]
  const accountOptions = [NONE_OPTION, ...accounts.map((a) => ({ value: a.id, label: a.name }))]

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Edit blocker"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] bg-black/30"
    >
      <div className="bg-white rounded-2xl border border-border shadow-lg w-full max-w-lg mx-4 sm:mx-0 max-h-[80vh] overflow-y-auto">
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2
                className="text-xl font-semibold text-ink"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
              >
                {isEdit ? 'Edit Blocker' : 'Report Blocker'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="text-muted hover:text-ink text-xl leading-none"
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <div>
              <label className={labelClass}>Title *</label>
              <input
                type="text"
                className={inputClass}
                placeholder="Short summary of the blocker"
                {...register('title')}
              />
              {errorText('title')}
            </div>

            <div>
              <label className={labelClass}>Description</label>
              <textarea
                className={`${inputClass} min-h-[120px] resize-y`}
                placeholder="Describe what is blocked..."
                {...register('description')}
              />
              {errorText('description')}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Due Date *</label>
                <DateInput type="date" className={inputClass} {...register('dueDate')} />
                {errorText('dueDate')}
              </div>
              <div>
                <label className={labelClass}>Status</label>
                <SelectMenu
                  value={(watch('status') as string) || 'PENDING'}
                  options={STATUS_OPTIONS}
                  onChange={(v) =>
                    setValue('status', v as CreateForm['status'], { shouldValidate: true })
                  }
                  ariaLabel="Status"
                />
                {errorText('status')}
              </div>
            </div>

            {!isClient && (
              <div>
                <label className={labelClass}>Assigned To *</label>
                <CreatableSelect
                  options={assigneeOptions}
                  value={watch('assignedToId') || ''}
                  onChange={(val) => setValue('assignedToId', val, { shouldValidate: true })}
                  placeholder="Select assignee"
                />
                {errorText('assignedToId')}
              </div>
            )}

            <div>
              <label className={labelClass}>Deliverable</label>
              <CreatableSelect
                options={deliverableOptions}
                value={watch('deliverableId') || ''}
                onChange={handleDeliverableChange}
                placeholder="None"
              />
              {errorText('deliverableId')}
            </div>

            <div className={`grid grid-cols-1 ${isClient ? '' : 'sm:grid-cols-2'} gap-4`}>
              <div>
                <label className={labelClass}>Project</label>
                <CreatableSelect
                  options={projectOptions}
                  value={watch('projectId') || ''}
                  onChange={handleProjectChange}
                  placeholder="None"
                  disabled={!!lockedProjectId && !isEdit}
                />
                {errorText('projectId')}
              </div>
              {!isClient && (
                <div>
                  <label className={labelClass}>Account *</label>
                  <CreatableSelect
                    options={accountOptions}
                    value={watch('accountId') || ''}
                    onChange={handleAccountChange}
                    placeholder="None"
                  />
                  {errorText('accountId')}
                </div>
              )}
            </div>

            <div>
              <label className={labelClass}>Caused By</label>
              <input
                type="text"
                className={inputClass}
                placeholder="Who or what is causing the blocker"
                {...register('blockerFrom')}
              />
              {errorText('blockerFrom')}
            </div>
          </div>

          <div className="px-6 py-4 border-t border-border flex items-center justify-end">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="border border-border text-ink hover:bg-gray-50 rounded-lg px-3 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-accent text-white hover:bg-accent/90 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
              >
                {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Report Blocker'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  )
}
