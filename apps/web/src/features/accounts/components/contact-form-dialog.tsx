import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useSaveContact } from '@/features/accounts/api'
import { createAccountContactSchema, updateAccountContactSchema } from '@agencyos/validation'
import { Modal } from '@/shared/components/modal'
import type { AccountContact } from '@agencyos/types'
import type { z } from 'zod'

type CreateContactForm = z.infer<typeof createAccountContactSchema>
type UpdateContactForm = z.infer<typeof updateAccountContactSchema>

interface ContactFormDialogProps {
  open: boolean
  onClose: () => void
  accountId: string
  contact?: AccountContact
}

const inputClass =
  'w-full px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink placeholder-muted bg-surface outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all'
const labelClass = 'block text-[11px] font-medium text-muted mb-1.5 uppercase tracking-wider'

export function ContactFormDialog({ open, onClose, accountId, contact }: ContactFormDialogProps) {
  const isEdit = !!contact
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateContactForm | UpdateContactForm>({
    resolver: zodResolver(isEdit ? updateAccountContactSchema : createAccountContactSchema),
    defaultValues: isEdit
      ? {
          name: contact.name,
          email: contact.email ?? '',
          phone: contact.phone ?? '',
          role: contact.role ?? '',
          isPrimary: contact.isPrimary,
        }
      : {
          name: '',
          email: '',
          phone: '',
          role: '',
          isPrimary: false,
        },
  })

  useEffect(() => {
    if (open) {
      reset(
        isEdit
          ? {
              name: contact.name,
              email: contact.email ?? '',
              phone: contact.phone ?? '',
              role: contact.role ?? '',
              isPrimary: contact.isPrimary,
            }
          : {
              name: '',
              email: '',
              phone: '',
              role: '',
              isPrimary: false,
            },
      )
    }
  }, [open, contact, isEdit, reset])

  const mutation = useSaveContact(accountId, contact?.id, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts', accountId] })
      toast.success(isEdit ? 'Contact updated' : 'Contact added')
      onClose()
    },
    onError: () => {
      toast.error(isEdit ? 'Failed to update contact' : 'Failed to add contact')
    },
  })

  const onSubmit = (data: CreateContactForm | UpdateContactForm) => {
    mutation.mutate(data)
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col modal-panel">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <h2
            className="text-2xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {isEdit ? 'Edit Contact' : 'Add Contact'}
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
          <form id="contact-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <p className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest mb-3">
                Contact Info
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Name</label>
                  <input {...register('name')} className={inputClass} placeholder="Contact name" />
                  {errors.name && (
                    <p className="text-xs text-tag-red-text mt-1">
                      {errors.name.message as string}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Role</label>
                  <input {...register('role')} className={inputClass} placeholder="e.g. CTO, PM" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <div>
                  <label className={labelClass}>Email</label>
                  <input
                    {...register('email', {
                      setValueAs: (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
                    })}
                    type="email"
                    className={inputClass}
                    placeholder="email@example.com"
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
                    {...register('phone')}
                    className={inputClass}
                    placeholder="+1 234 567 8900"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-border" />

            <div className="flex items-center gap-2.5">
              <input
                {...register('isPrimary')}
                type="checkbox"
                id="isPrimary"
                className="w-4 h-4 rounded border-border text-ink focus:ring-ink/20"
              />
              <label htmlFor="isPrimary" className="text-sm text-ink">
                Mark as primary contact
              </label>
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
            form="contact-form"
            disabled={isSubmitting || mutation.isPending}
            className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
          >
            {isSubmitting || mutation.isPending
              ? 'Saving...'
              : isEdit
                ? 'Update Contact'
                : 'Add Contact'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
