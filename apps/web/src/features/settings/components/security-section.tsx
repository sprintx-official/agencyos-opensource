import { useState } from 'react'
import { toast } from 'sonner'
import { useChangePassword } from '../hooks/use-profile'
import { inputClass, labelClass } from '@/shared/lib/constants'

export function SecuritySection() {
  const [showPassword, setShowPassword] = useState(false)
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })

  const passwordMutation = useChangePassword(() => {
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
    setShowPassword(false)
  })

  return (
    <div className="bg-white border border-border rounded-xl">
      <div className="px-6 py-4 border-b border-border">
        <h2 className="text-sm font-semibold text-ink uppercase tracking-wider">Security</h2>
      </div>

      {showPassword ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (passwordForm.newPassword !== passwordForm.confirmPassword) {
              toast.error('Passwords do not match')
              return
            }
            passwordMutation.mutate(passwordForm)
          }}
          className="p-6 space-y-4"
        >
          <div>
            <label className={labelClass}>Current Password</label>
            <input
              type="password"
              className={inputClass}
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
              }
              required
            />
          </div>
          <div>
            <label className={labelClass}>New Password</label>
            <input
              type="password"
              className={inputClass}
              value={passwordForm.newPassword}
              onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
              required
            />
          </div>
          <div>
            <label className={labelClass}>Confirm Password</label>
            <input
              type="password"
              className={inputClass}
              value={passwordForm.confirmPassword}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
              }
              required
            />
          </div>
          <p className="text-[11px] text-muted">Must be at least 8 characters.</p>
          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={passwordMutation.isPending}
              className="bg-accent text-surface rounded-lg px-5 py-2 text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-40"
            >
              {passwordMutation.isPending ? 'Updating...' : 'Update Password'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPassword(false)
                setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
              }}
              className="text-sm text-muted hover:text-ink transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-warm flex items-center justify-center">
                <svg
                  className="w-4 h-4 text-accent"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  viewBox="0 0 24 24"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-ink">Password</p>
                <p className="text-xs text-muted">Last changed — unknown</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPassword(true)}
              className="text-sm text-ink font-medium hover:underline"
            >
              Change
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
