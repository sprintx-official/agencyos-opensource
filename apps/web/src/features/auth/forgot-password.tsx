import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { forgotPasswordSchema } from '@agencyos/validation'
import { useForgotPassword } from './api'
import type { z } from 'zod'

type ForgotForm = z.infer<typeof forgotPasswordSchema>

export function ForgotPassword() {
  const [loading, setLoading] = useState(false)
  const forgot = useForgotPassword()
  const [sent, setSent] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotPasswordSchema),
  })

  const onSubmit = async (data: ForgotForm) => {
    setLoading(true)
    try {
      await forgot.mutateAsync(data)
      setSent(true)
      toast.success('Check your email for a reset link')
    } catch {
      toast.error('Something went wrong')
    } finally {
      setLoading(false)
    }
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
          <p className="text-sm text-muted mb-6">
            {sent
              ? 'If that email is registered, you will receive a reset link shortly.'
              : "Enter your email and we'll send you a reset link."}
          </p>

          {!sent ? (
            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <div className="mb-5">
                <label
                  htmlFor="email"
                  className="block text-xs font-medium text-ink mb-1.5 tracking-wide uppercase"
                  style={{ letterSpacing: '0.06em' }}
                >
                  Email
                </label>
                <input
                  type="email"
                  id="email"
                  placeholder="you@agency.com"
                  autoComplete="email"
                  {...register('email')}
                  className="w-full border border-border rounded-lg px-3.5 py-2.5 text-sm text-ink placeholder-muted bg-surface transition-all duration-150 outline-none focus:border-accent focus:shadow-[0_0_0_3px_rgba(45,45,42,0.07)]"
                />
                {errors.email && (
                  <p className="text-xs text-tag-red-text mt-1">{errors.email.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg px-4 py-2.5 text-sm font-medium text-white tracking-wide bg-accent hover:bg-ink active:bg-[#111110] transition-colors disabled:opacity-50"
              >
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>

              <div className="mt-4 text-center">
                <Link to="/login" className="text-sm text-muted hover:text-ink transition-colors">
                  &larr; Back to sign in
                </Link>
              </div>
            </form>
          ) : (
            <div className="text-center">
              <div className="mb-4 flex items-center gap-2 px-4 py-3 bg-tag-green border border-green-200 rounded-md">
                <svg
                  className="w-4 h-4 text-tag-green-text flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <p className="text-sm text-tag-green-text font-medium">
                  Check your email for a reset link.
                </p>
              </div>
              <Link to="/login" className="text-sm text-muted hover:text-ink transition-colors">
                &larr; Back to sign in
              </Link>
            </div>
          )}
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
