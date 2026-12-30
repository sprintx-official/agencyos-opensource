import { SelectMenu } from '@/shared/components/select-menu'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CUSTOM_ROLE_BASE } from '@agencyos/types'
import { useAccessRoles } from '@/features/access-roles/hooks'
import { customRoleId, customRoleOptions } from '@/features/access-roles/role-options'
import { useAuthStore } from '@/shared/lib/auth'
import { useInviteUser } from '../hooks/use-team'
import { InviteClientModal } from './invite-client-modal'

const inviteFormSchema = z.object({
  email: z.string().email('Invalid email address'),
  // A built-in role, or a custom one as `custom:<id>`.
  role: z.string().min(1, 'Role is required'),
})

type InviteForm = z.infer<typeof inviteFormSchema>

export function InviteForm() {
  const currentUser = useAuthStore((s) => s.user)
  const canInviteOwner = currentUser?.role === 'OWNER'
  const canInviteClient =
    currentUser?.role === 'OWNER' ||
    currentUser?.role === 'BD' ||
    currentUser?.role === 'BD_MANAGER'

  const { data: accessRoles } = useAccessRoles(canInviteOwner)

  const roleOptions = [
    { value: 'BD', label: 'BD' },
    { value: 'BD_MANAGER', label: 'BD Manager' },
    { value: 'BD_INTERN', label: 'BD Intern' },
    { value: 'BUILDER', label: 'Builder' },
    { value: 'TEAM_LEAD', label: 'Team Lead' },
    { value: 'HR', label: 'HR' },
    ...(canInviteOwner ? [{ value: 'OWNER', label: 'Owner' }] : []),
    ...(canInviteClient ? [{ value: 'CLIENT', label: 'Client' }] : []),
    ...customRoleOptions(accessRoles),
  ]

  const [clientModalOpen, setClientModalOpen] = useState<{ email: string } | null>(null)

  const inviteMutation = useInviteUser('Invite sent!', () => reset())

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<InviteForm>({
    resolver: zodResolver(inviteFormSchema),
    defaultValues: { email: '', role: 'BD' },
  })

  const onSubmit = handleSubmit((data) => {
    if (data.role === 'CLIENT') {
      setClientModalOpen({ email: data.email })
      return
    }
    const accessRoleId = customRoleId(data.role)
    inviteMutation.mutate(
      accessRoleId ? { email: data.email, role: CUSTOM_ROLE_BASE, accessRoleId } : data,
    )
  })

  return (
    <div id="invite-section" className="bg-white border border-border rounded-lg p-6">
      <div className="mb-5">
        <h2
          className="text-xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Invite Member
        </h2>
        <p className="text-sm text-muted mt-0.5">
          Send an email invite to add a new team member to AgencyOS.
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="flex flex-col sm:flex-row gap-3 items-start sm:items-end"
      >
        <div className="flex-1 min-w-0">
          <label className="block text-xs font-medium text-muted mb-1.5 uppercase tracking-wide">
            Email Address
          </label>
          <input
            id="invite-email"
            type="email"
            placeholder="colleague@example.com"
            {...register('email')}
            className="w-full px-3.5 py-2.5 border border-border rounded-md text-sm text-ink placeholder-muted bg-surface outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all"
          />
          {errors.email && <p className="text-xs text-tag-red-text mt-1">{errors.email.message}</p>}
        </div>

        <div className="w-full sm:w-44 flex-shrink-0">
          <label className="block text-xs font-medium text-muted mb-1.5 uppercase tracking-wide">
            Role
          </label>
          <SelectMenu
            value={watch('role') ?? 'BD'}
            options={roleOptions}
            onChange={(role) => setValue('role', role, { shouldValidate: true })}
            ariaLabel="Role"
          />
          {errors.role && <p className="text-xs text-tag-red-text mt-1">{errors.role.message}</p>}
        </div>

        <div className="flex-shrink-0">
          <button
            type="submit"
            disabled={inviteMutation.isPending}
            className="flex items-center gap-2 bg-accent text-surface text-sm font-medium px-5 py-2.5 rounded-md hover:bg-accent/90 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M22 2 11 13M22 2 15 22l-4-9-9-4 20-7Z" />
            </svg>
            {inviteMutation.isPending ? 'Sending...' : 'Send Invite'}
          </button>
        </div>
      </form>

      {clientModalOpen && (
        <InviteClientModal
          email={clientModalOpen.email}
          onClose={() => setClientModalOpen(null)}
          onSuccess={() => {
            setClientModalOpen(null)
            reset()
          }}
        />
      )}
    </div>
  )
}
