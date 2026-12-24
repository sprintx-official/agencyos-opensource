import { SelectMenu } from '@/shared/components/select-menu'
import { useState, useEffect } from 'react'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { useAuthStore } from '@/shared/lib/auth'
import { Modal } from '@/shared/components/modal'
import type { User } from '@agencyos/types'
import { useDesignationSuggestions, useUpdateMember } from '../hooks/use-team'
import { useAccessRoles } from '@/features/access-roles/hooks'
import {
  customRoleId,
  customRoleOptions,
  customRoleValue,
} from '@/features/access-roles/role-options'
import { useActiveShifts } from '@/features/attendance/hooks/use-shifts'

interface EditMemberModalProps {
  user: User
  onClose: () => void
}

const ROLE_OPTIONS = [
  { value: 'OWNER', label: 'Owner' },
  { value: 'BD', label: 'BD' },
  { value: 'BD_MANAGER', label: 'BD Manager' },
  { value: 'BD_INTERN', label: 'BD Intern' },
  { value: 'BUILDER', label: 'Builder' },
  { value: 'TEAM_LEAD', label: 'Team Lead' },
  { value: 'HR', label: 'HR' },
]

export function EditMemberModal({ user, onClose }: EditMemberModalProps) {
  const currentRole = useAuthStore((s) => s.user?.role)
  const isOwner = currentRole === 'OWNER'
  const isHrOrOwner = currentRole === 'OWNER' || currentRole === 'HR'
  const [form, setForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    phone: '',
    designation: '',
    role: '' as string,
    shiftId: '' as string,
  })

  useEffect(() => {
    setForm({
      email: user.email || '',
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      phone: user.phone || '',
      designation: user.designation || '',
      role: user.accessRole ? customRoleValue(user.accessRole.id) : user.role,
      shiftId: user.shift?.id ?? '',
    })
  }, [user])

  const {
    data: activeShifts = [],
    isLoading: shiftsLoading,
    isError: shiftsError,
  } = useActiveShifts()

  const { data: designationSuggestions = [] } = useDesignationSuggestions(isHrOrOwner)
  const shiftOptions = [
    { value: '', label: 'No shift' },
    ...activeShifts.map((s) => ({
      value: s.id,
      label: `${s.name} · ${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}`,
    })),
  ]
  const updateMember = useUpdateMember(user.id, onClose)
  const { data: accessRoles } = useAccessRoles(isOwner)
  const savedRole = user.accessRole ? customRoleValue(user.accessRole.id) : user.role

  const saveMember = () => {
    const { role, email, designation } = form
    const profile: Record<string, string> = {}
    if (form.firstName !== user.firstName) profile.firstName = form.firstName
    if (form.lastName !== user.lastName) profile.lastName = form.lastName
    if (form.phone !== (user.phone ?? '')) profile.phone = form.phone
    if (email !== user.email) profile.email = email
    const trimmedDesignation = designation.trim()
    const nextShiftId = form.shiftId === '' ? null : form.shiftId
    updateMember.mutate({
      profile,
      role: role !== savedRole && !customRoleId(role) ? role : null,
      accessRoleId: role !== savedRole ? customRoleId(role) : null,
      designation:
        isHrOrOwner && trimmedDesignation !== (user.designation ?? '')
          ? { designation: trimmedDesignation === '' ? null : trimmedDesignation }
          : null,
      shiftId:
        isHrOrOwner && nextShiftId !== (user.shift?.id ?? null) ? { value: nextShiftId } : null,
    })
  }

  return (
    <Modal open onClose={onClose}>
      <div className="relative bg-white rounded-xl border border-border shadow-xl w-full max-w-md modal-panel">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink uppercase tracking-wider">Edit Member</h2>
          <button onClick={onClose} className="text-muted hover:text-ink transition-colors">
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            saveMember()
          }}
          className="p-6 space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>First Name</label>
              <input
                className={inputClass}
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={labelClass}>Last Name</label>
              <input
                className={inputClass}
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                required
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Email</label>
            <input
              type="email"
              className={inputClass}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Phone</label>
              <input
                className={inputClass}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+1 (555) 000-0000"
              />
            </div>
            {isOwner && (
              <div>
                <label className={labelClass}>Role</label>
                <SelectMenu
                  value={form.role}
                  options={[...ROLE_OPTIONS, ...customRoleOptions(accessRoles)]}
                  onChange={(role) => setForm({ ...form, role })}
                  ariaLabel="Role"
                />
              </div>
            )}
          </div>
          {isHrOrOwner && (
            <div>
              <label className={labelClass}>Designation</label>
              <input
                className={inputClass}
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                list="designation-suggestions"
                maxLength={100}
                placeholder="e.g. Senior Backend Developer"
              />
              <datalist id="designation-suggestions">
                {designationSuggestions.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
          )}
          {isHrOrOwner && (
            <div>
              <label className={labelClass}>Shift</label>
              <SelectMenu
                value={form.shiftId}
                options={shiftOptions}
                onChange={(shiftId) => setForm({ ...form, shiftId })}
                ariaLabel="Shift"
                disabled={shiftsLoading || shiftsError}
              />
              {shiftsError && <p className="text-xs text-red-600 mt-1">Failed to load shifts</p>}
            </div>
          )}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="text-sm text-muted hover:text-ink transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateMember.isPending}
              className="bg-accent text-surface rounded-lg px-5 py-2 text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-40"
            >
              {updateMember.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
