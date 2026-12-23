import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSearchParams, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { isAxiosError } from 'axios'
import { resetPasswordSchema } from '@agencyos/validation'
import { useResetPassword } from './api'
import type { z } from 'zod'

type ResetForm = z.infer<typeof resetPasswordSchema>

export function ResetPassword() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const reset = useResetPassword()
  const token = searchParams.get('token') || ''

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token },
  })

  const onSubmit = async (data: ResetForm) => {
    setLoading(true)
    try {
      await reset.mutateAsync(data)
      toast.success('Password updated! Please log in.')
      navigate('/login')
    } catch (err: unknown) {
      toast.error(
        isAxiosError(err) ? err.response?.data?.error?.message || 'Reset failed' : 'Reset failed',
      )
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <div className="bg-surface min-h-screen flex items-center justify-center">
        <div className="bg-white border border-border rounded-xl px-5 py-6 sm:px-8 sm:py-8 shadow-sm w-full max-w-sm text-center mx-4 sm:mx-0">
          <p className="text-tag-red-text">Invalid reset link. No token provided.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-surface min-h-screen flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-10 text-center">
          <h1
            className="text-3xl text-ink tracking-tight leading-none"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            AgencyOS
          </h1>
          <p className="mt-2 text-sm text-muted font-light tracking-wide">
            Your context, centralized.
          </p>
        </div>

        <div className="bg-white border border-border rounded-xl px-5 py-6 sm:px-8 sm:py-8 shadow-sm">
          <h2
            className="text-xl text-ink mb-2 leading-tight"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Reset Password
          </h2>
          <p className="text-sm text-muted mb-6">Enter your new password below.</p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <input type="hidden" {...register('token')} />

            <div className="mb-5">
              <label
                htmlFor="newPassword"
                className="block text-xs font-medium text-ink mb-1.5 tracking-wide uppercase"
                style={{ letterSpacing: '0.06em' }}
              >
                New Password
              </label>
              <input
                id="newPassword"
                type="password"
                {...register('newPassword')}
                className="w-full border border-border rounded-lg px-3.5 py-2.5 text-sm text-ink placeholder-muted bg-surface transition-all duration-150 outline-none focus:border-accent focus:shadow-[0_0_0_3px_rgba(45,45,42,0.07)]"
              />
              {errors.newPassword && (
                <p className="text-xs text-tag-red-text mt-1">{errors.newPassword.message}</p>
              )}
              <p className="text-xs text-muted mt-1.5">
                Min 8 characters, one uppercase letter, one number
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg px-4 py-2.5 text-sm font-medium text-white tracking-wide bg-accent hover:bg-ink active:bg-[#111110] transition-colors disabled:opacity-50"
            >
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>
        </div>
      </div>

      <footer className="mt-16 pb-8 text-center">
        <p className="text-xs text-muted" style={{ letterSpacing: '0.02em' }}>
          &copy; 2026 AgencyOS. All rights reserved.
        </p>
      </footer>
    </div>
  )
}
