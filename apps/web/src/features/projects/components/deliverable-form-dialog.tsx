import { useEffect } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { Modal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import { createDeliverableSchema, updateDeliverableSchema } from '@agencyos/validation'
import type { DeliverableInfo, ProjectMemberInfo } from '@agencyos/types'
import { useCreateDeliverable, useSalesChannels, useUpdateDeliverable } from '../api/deliverables'
import { DeliverableFinancialFields, DeliverableDateFields } from './deliverable-form-fields'
import {
  buildCreatePayload,
  buildDeliverableDefaults,
  buildUpdatePayload,
  type CreateDeliverableForm,
  type UpdateDeliverableForm,
} from './deliverable-form-helpers'

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'IN_REVIEW', label: 'In Review' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ON_HOLD', label: 'On Hold' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

const ORDER_TYPE_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'REPEAT', label: 'Repeat (upsell)' },
  { value: 'RETAINER', label: 'Retainer (maintenance)' },
]

type CreateForm = CreateDeliverableForm
type UpdateForm = UpdateDeliverableForm

interface DeliverableFormDialogProps {
  open: boolean
  onClose: () => void
  projectId: string
  deliverable?: DeliverableInfo
  members: ProjectMemberInfo[]
}

export function DeliverableFormDialog({
  open,
  onClose,
  projectId,
  deliverable,
  members,
}: DeliverableFormDialogProps) {
  const isEdit = !!deliverable
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateForm>({
    resolver: zodResolver(
      isEdit ? updateDeliverableSchema : createDeliverableSchema,
    ) as unknown as Resolver<CreateForm>,
    defaultValues: buildDeliverableDefaults(deliverable),
  })

  const billingType = watch('billingType') || 'FIXED'

  useEffect(() => {
    if (open) reset(buildDeliverableDefaults(deliverable))
  }, [open, deliverable, reset])

  const { data: salesChannels = [] } = useSalesChannels(open)

  const createMutation = useCreateDeliverable(projectId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['deliverables-list'] })
      toast.success('Deliverable created')
      onClose()
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to create deliverable')),
  })

  const updateMutation = useUpdateDeliverable(projectId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['deliverables-list'] })
      queryClient.invalidateQueries({ queryKey: ['deliverable', deliverable!.id] })
      toast.success('Deliverable updated')
      onClose()
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to update deliverable')),
  })

  const onSubmit = (data: CreateForm) => {
    if (isEdit) {
      updateMutation.mutate({
        id: deliverable!.id,
        fields: buildUpdatePayload(data as UpdateForm),
      })
    } else {
      createMutation.mutate(buildCreatePayload(data))
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Modal open={open} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-5xl mx-4 sm:mx-0 max-h-[92vh] flex flex-col modal-panel">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <h2
            className="text-2xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {isEdit ? 'Edit Deliverable' : 'Add Deliverable'}
          </h2>
          <button
            onClick={onClose}
            className="text-muted hover:text-ink transition-colors p-1.5 hover:bg-warm rounded-lg"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 sm:px-7">
          <form id="deliverable-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <p className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest mb-3">
                Basic Info
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className={labelClass}>Name *</label>
                  <input
                    type="text"
                    placeholder="Deliverable name"
                    {...register('name')}
                    className={inputClass}
                  />
                  {errors.name && (
                    <p className="text-xs text-tag-red-text mt-1">
                      {errors.name.message as string}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Assigned To</label>
                  <SelectMenu
                    ariaLabel="Assigned to"
                    value={watch('assignedToId') ?? ''}
                    onChange={(v) => setValue('assignedToId', v, { shouldDirty: true })}
                    options={[
                      { value: '', label: 'Unassigned' },
                      ...members.map((m) => ({
                        value: m.userId,
                        label: m.user ? `${m.user.firstName} ${m.user.lastName}` : m.userId,
                      })),
                    ]}
                    searchable
                  />
                </div>
                <div className="md:col-span-3">
                  <label className={labelClass}>
                    Description{' '}
                    <span className="normal-case tracking-normal font-normal text-muted/50">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    placeholder="What does this deliverable involve?"
                    rows={2}
                    {...register('description')}
                    className={inputClass + ' resize-none'}
                  />
                </div>
                <div>
                  <label className={labelClass}>Status *</label>
                  <SelectMenu
                    ariaLabel="Status"
                    value={watch('status') ?? 'PENDING'}
                    onChange={(v) =>
                      setValue('status', v as CreateForm['status'], {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    options={STATUS_OPTIONS}
                  />
                  {errors.status && (
                    <p className="text-xs text-tag-red-text mt-1">
                      {errors.status.message as string}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Billing Type *</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setValue('billingType', 'FIXED', { shouldValidate: true })}
                      className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-colors ${
                        billingType === 'FIXED'
                          ? 'bg-ink text-surface border-ink'
                          : 'bg-surface text-muted border-border hover:border-ink/30'
                      }`}
                    >
                      Fixed
                    </button>
                    <button
                      type="button"
                      onClick={() => setValue('billingType', 'HOURLY', { shouldValidate: true })}
                      className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-colors ${
                        billingType === 'HOURLY'
                          ? 'bg-ink text-surface border-ink'
                          : 'bg-surface text-muted border-border hover:border-ink/30'
                      }`}
                    >
                      Hourly
                    </button>
                  </div>
                  {errors.billingType && (
                    <p className="text-xs text-tag-red-text mt-1">
                      {errors.billingType.message as string}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Order Type *</label>
                  <SelectMenu
                    ariaLabel="Order type"
                    value={watch('orderType') ?? 'NEW'}
                    onChange={(v) =>
                      setValue('orderType', v as CreateForm['orderType'], {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    options={ORDER_TYPE_OPTIONS}
                  />
                  {errors.orderType && (
                    <p className="text-xs text-tag-red-text mt-1">
                      {errors.orderType.message as string}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-border" />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <DeliverableFinancialFields
                billingType={billingType}
                register={register}
                watch={watch}
                setValue={setValue}
                salesChannels={salesChannels}
                initialBudget={deliverable?.budget ?? ''}
              />
              <DeliverableDateFields register={register} errors={errors} />
            </div>
          </form>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-surface/80 backdrop-blur-sm rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted hover:text-ink px-4 py-2.5 rounded-lg hover:bg-warm transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="deliverable-form"
            disabled={isPending}
            className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
          >
            {isPending
              ? isEdit
                ? 'Saving...'
                : 'Creating...'
              : isEdit
                ? 'Save Changes'
                : 'Create Deliverable'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
