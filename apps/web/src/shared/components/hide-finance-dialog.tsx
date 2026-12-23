import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import axios from 'axios'
import { Modal } from './modal'
import { api } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { inputClass, labelClass } from '@/shared/lib/constants'

interface HideFinanceDialogProps {
  open: boolean
  onClose: () => void
}

export function HideFinanceDialog({ open, onClose }: HideFinanceDialogProps) {
  const user = useAuthStore((s) => s.user)
  const setAuth = useAuthStore((s) => s.setAuth)
  const accessToken = useAuthStore((s) => s.accessToken)
  const currentlyHidden = !!user?.hideFinance
  const nextState = !currentlyHidden

  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setPassword('')
      setError(null)
      requestAnimationFrame(() => passwordRef.current?.focus())
    }
  }, [open])

  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch<{ data: { hideFinance: boolean } }>(
        '/users/me/hide-finance',
        { password, hideFinance: nextState },
      )
      return data.data.hideFinance
    },
    onSuccess: (hideFinance) => {
      if (user && accessToken) {
        setAuth(accessToken, { ...user, hideFinance })
      }
      toast.success(hideFinance ? 'Finance hidden' : 'Finance visible')
      onClose()
    },
    onError: (err) => {
      if (axios.isAxiosError(err) && err.response?.data?.error?.code === 'INVALID_PASSWORD') {
        setError('Incorrect password')
        passwordRef.current?.focus()
        passwordRef.current?.select()
        return
      }
      toast.error('Failed to update preference')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!password) {
      setError('Password is required')
      return
    }
    setError(null)
    mutation.mutate()
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-sm mx-4 sm:mx-0 modal-panel">
        <div className="px-6 pt-6 pb-4 border-b border-border">
          <h2
            className="text-xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {nextState ? 'Hide finance' : 'Show finance'}
          </h2>
          <p className="text-sm text-muted mt-1">
            {nextState
              ? 'Mask all revenue, prices, and budgets across the app. Enter your password to confirm.'
              : 'Reveal all financial values across the app. Enter your password to confirm.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          <div>
            <label htmlFor="hide-finance-password" className={labelClass}>
              Password
            </label>
            <input
              id="hide-finance-password"
              ref={passwordRef}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              disabled={mutation.isPending}
            />
            {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="px-4 py-2 text-sm font-medium text-ink hover:bg-warm rounded-md transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-ink hover:bg-ink/90 rounded-md transition-colors disabled:opacity-50"
            >
              {mutation.isPending ? 'Confirming…' : 'Confirm'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
