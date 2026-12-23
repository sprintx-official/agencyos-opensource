import { useState, useEffect } from 'react'
import { useUpdateProfile } from '../hooks/use-profile'
import { useAuthStore } from '@/shared/lib/auth'
import { inputClass, labelClass } from '@/shared/lib/constants'

interface Profile {
  email?: string
  firstName?: string
  lastName?: string
  phone?: string
}

export function EditProfileForm({ profile }: { profile?: Profile }) {
  const user = useAuthStore((s) => s.user)

  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '' })

  useEffect(() => {
    if (profile) {
      setForm({
        firstName: profile.firstName || '',
        lastName: profile.lastName || '',
        phone: profile.phone || '',
      })
    }
  }, [profile])

  const hasChanges =
    profile &&
    (form.firstName !== (profile.firstName || '') ||
      form.lastName !== (profile.lastName || '') ||
      form.phone !== (profile.phone || ''))

  const updateMutation = useUpdateProfile(user?.id)

  return (
    <div className="bg-white border border-border rounded-xl">
      <div className="px-6 py-4 border-b border-border">
        <h2 className="text-sm font-semibold text-ink uppercase tracking-wider">
          Personal Information
        </h2>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          updateMutation.mutate(form)
        }}
        className="p-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-5">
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
          <div>
            <label className={labelClass}>Email</label>
            <input type="email" className={inputClass} value={profile?.email || ''} disabled />
            <p className="text-[11px] text-muted mt-1">Contact your admin to change email.</p>
          </div>
          <div>
            <label className={labelClass}>Phone</label>
            <input
              className={inputClass}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+1 (555) 000-0000"
            />
          </div>
        </div>

        <div className="flex items-center justify-end mt-6 pt-5 border-t border-border">
          <button
            type="submit"
            disabled={updateMutation.isPending || !hasChanges}
            className="bg-accent text-surface rounded-lg px-5 py-2 text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-40"
          >
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  )
}
