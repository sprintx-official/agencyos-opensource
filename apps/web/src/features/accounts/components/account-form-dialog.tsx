import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { createAccountSchema, updateAccountSchema } from '@agencyos/validation'
import {
  useBdUsers,
  useCreateAccount,
  useUpdateAccount,
  type ApiError,
} from '@/features/accounts/api'
import { useTagsMeta } from '@/features/accounts/filters/use-filter-meta'
import type { Account } from '@agencyos/types'
import { COUNTRIES } from '@/shared/lib/countries'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { Modal } from '@/shared/components/modal'
import { AccountClassificationSection } from './account-classification-section'
import { AccountSourceSection } from './account-source-section'
import {
  buildAccountFormDefaults,
  type CreateAccountForm as CreateForm,
  type UpdateAccountForm as UpdateForm,
} from './account-form-defaults'

interface AccountFormDialogProps {
  open: boolean
  onClose: () => void
  account?: Account
}

export function AccountFormDialog({ open, onClose, account }: AccountFormDialogProps) {
  const isEdit = !!account
  const queryClient = useQueryClient()

  const form = useForm<CreateForm>({
    resolver: zodResolver(
      isEdit ? updateAccountSchema : createAccountSchema,
    ) as unknown as Resolver<CreateForm>,
    defaultValues: buildAccountFormDefaults(account),
  })
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = form

  useEffect(() => {
    if (open) reset(buildAccountFormDefaults(account))
  }, [open, account, reset])

  const { data: tags = [] } = useTagsMeta(open)
  const { data: bdUsers = [] } = useBdUsers(open && !isEdit)

  const createMutation = useCreateAccount<CreateForm>({
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      toast.success('Account created')
      onClose()
    },
    onError: (err: ApiError) =>
      toast.error(err.response?.data?.error?.message || 'Failed to create account'),
  })

  const updateMutation = useUpdateAccount({
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['accounts', account!.id] })
      toast.success('Account updated')
      onClose()
    },
    onError: (err: ApiError) =>
      toast.error(err.response?.data?.error?.message || 'Failed to update account'),
  })

  const onSubmit = (data: CreateForm) => {
    const cleaned = { ...data, lostReason: data.lostReason || null }
    if (isEdit) updateMutation.mutate({ id: account.id, data: cleaned as UpdateForm })
    else createMutation.mutate(cleaned)
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  const selectedPlatforms = watch('platforms') || []
  const selectedTagIds = watch('tagIds') || []

  return (
    <Modal open={open} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col modal-panel">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <h2
            className="text-2xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {isEdit ? 'Edit Account' : 'Add Account'}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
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

        <div className="overflow-y-auto flex-1 px-6 py-5">
          <form id="account-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <p className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest mb-3">
                Basic Info
              </p>
              <div>
                <label className={labelClass}>Name · required</label>
                <input
                  type="text"
                  placeholder="Account name"
                  {...register('name')}
                  className={inputClass}
                />
                {errors.name && (
                  <p className="text-xs text-tag-red-text mt-1">{errors.name.message as string}</p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <div>
                  <label className={labelClass}>Email</label>
                  <input
                    type="email"
                    placeholder="name@example.com"
                    {...register('email')}
                    className={inputClass}
                  />
                  {errors.email && (
                    <p className="text-xs text-tag-red-text mt-1">
                      {errors.email.message as string}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Phone</label>
                  <input
                    type="text"
                    placeholder="+1 (555) 123-4567"
                    {...register('phone')}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="mt-3">
                <label className={labelClass}>
                  Contacted Date{' '}
                  <span className="normal-case tracking-normal font-normal text-muted/50">
                    (when the lead actually came in)
                  </span>
                </label>
                <DateInput
                  type="date"
                  {...register('contactedAt')}
                  className={inputClass}
                  max={new Date().toISOString().slice(0, 10)}
                />
                <p className="text-[11px] text-muted/70 mt-1">
                  Defaults to today. Backdate if the message arrived earlier and you're entering it
                  late.
                </p>
              </div>
            </div>

            <div className="border-t border-border" />

            <AccountSourceSection form={form} />

            <div className="border-t border-border" />

            <details>
              <summary className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest cursor-pointer">
                More — country, tags, est. value, assignment, notes
              </summary>
              <div className="pt-4 space-y-4">
                <AccountClassificationSection
                  form={form}
                  selectedPlatforms={selectedPlatforms}
                  selectedTagIds={selectedTagIds}
                  tags={tags}
                  bdUsers={bdUsers}
                  isEdit={isEdit}
                />
                <div>
                  <label className={labelClass}>Country</label>
                  <input
                    type="text"
                    placeholder="Start typing to search..."
                    list="countries-list"
                    {...register('country')}
                    className={inputClass}
                  />
                  <datalist id="countries-list">
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className={labelClass}>Notes</label>
                  <textarea
                    placeholder="Optional notes about this account..."
                    rows={3}
                    {...register('notes')}
                    className={inputClass + ' resize-none'}
                  />
                </div>
              </div>
            </details>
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
            form="account-form"
            disabled={isPending}
            className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
          >
            {isPending
              ? isEdit
                ? 'Saving...'
                : 'Creating...'
              : isEdit
                ? 'Save Changes'
                : 'Create Account'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
