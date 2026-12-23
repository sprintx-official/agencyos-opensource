import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { isAxiosError } from 'axios'
import { Eye, EyeOff } from 'lucide-react'
import { loginSchema } from '@agencyos/validation'
import { useLogin } from './api'
import { useAuthStore } from '@/shared/lib/auth'
import type { z } from 'zod'

type LoginForm = z.infer<typeof loginSchema>

function safeNextPath(next: string | null): string {
  if (!next) return '/'
  // Open-redirect guard: reject protocol-relative (//host) and absolute URLs
  if (!next.startsWith('/') || next.startsWith('//')) return '/'
  return next
}

export function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [loading, setLoading] = useState(false)
  const login = useLogin()
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginForm) => {
    setLoading(true)
    try {
      const res = await login.mutateAsync(data)
      setAuth(res.data.accessToken, res.data.user)
      toast.success('Welcome back!')
      const target =
        res.data.user.role === 'CLIENT' ? '/tasks' : safeNextPath(searchParams.get('next'))
      navigate(target, { replace: true })
    } catch (err: unknown) {
      toast.error(
        isAxiosError(err) ? err.response?.data?.error?.message || 'Login failed' : 'Login failed',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-surface min-h-screen flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-10 text-center flex flex-col items-center">
          <img src="/os-logo.svg" alt="AgencyOS" className="w-24 h-24 object-contain -mb-2" />
          <h1
            className="text-xl text-ink tracking-tight leading-none"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            AgencyOS
          </h1>
        </div>

        <div className="bg-white border border-border rounded-xl px-5 py-6 sm:px-8 sm:py-8 shadow-sm">
          <h2
            className="text-xl text-ink mb-6 leading-tight"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Sign in to your workspace
          </h2>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="mb-4">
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

            <div className="mb-6">
              <label
                htmlFor="password"
                className="block text-xs font-medium text-ink mb-1.5 tracking-wide uppercase"
                style={{ letterSpacing: '0.06em' }}
              >
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  {...register('password')}
                  className="w-full border border-border rounded-lg px-3.5 py-2.5 pr-10 text-sm text-ink placeholder-muted bg-surface transition-all duration-150 outline-none focus:border-accent focus:shadow-[0_0_0_3px_rgba(45,45,42,0.07)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-tag-red-text mt-1">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg px-4 py-2.5 text-sm font-medium text-white tracking-wide bg-accent hover:bg-ink active:bg-[#111110] transition-colors disabled:opacity-50"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  Signing in...
                </span>
              ) : (
                'Sign In'
              )}
            </button>

            <div className="mt-4 text-center">
              <Link
                to="/forgot-password"
                className="text-sm text-muted hover:text-ink transition-colors"
              >
                Forgot password?
              </Link>
            </div>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-muted">
          Don't have an account? <span className="text-ink font-medium">Contact your admin.</span>
        </p>
      </div>

      <footer className="mt-16 pb-8 text-center">
        <p className="text-xs text-muted" style={{ letterSpacing: '0.02em' }}>
          &copy; 2026 AgencyOS. All rights reserved.
        </p>
      </footer>
    </div>
  )
}
