import { useState } from 'react'
import { useSetUserPassword } from '../hooks/use-team'

interface SetPasswordPopoverProps {
  userId: string
  userName: string
  x: number
  y: number
  onClose: () => void
}

export function SetPasswordPopover({ userId, userName, x, y, onClose }: SetPasswordPopoverProps) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const mutation = useSetUserPassword(userId, userName, onClose)

  const isValid = password.length >= 8 && password === confirm

  return (
    <div className="fixed inset-0 z-40" onClick={onClose}>
      <div
        className="fixed z-50 bg-white border border-border rounded-lg shadow-lg p-3 w-[260px]"
        style={{ left: x, top: y }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-[10px] font-medium text-muted uppercase tracking-wider mb-2">
          Set password for {userName}
        </p>
        <div className="space-y-2">
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="New password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full text-xs border border-border rounded-md px-2 py-1.5 pr-8 focus:outline-none focus:ring-1 focus:ring-accent"
              autoFocus
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink text-[10px]"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Confirm password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="w-full text-xs border border-border rounded-md px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-accent"
          />
          {password.length > 0 && password.length < 8 && (
            <p className="text-[10px] text-red-500">Min 8 characters</p>
          )}
          {confirm.length > 0 && password !== confirm && (
            <p className="text-[10px] text-red-500">Passwords don&apos;t match</p>
          )}
          <button
            onClick={() => mutation.mutate(password)}
            disabled={!isValid || mutation.isPending}
            className="w-full text-xs bg-accent text-surface rounded-md py-1.5 hover:bg-accent/90 disabled:opacity-40 transition-colors"
          >
            {mutation.isPending ? 'Saving...' : 'Set Password'}
          </button>
        </div>
      </div>
    </div>
  )
}
