import { Router, Request, Response, CookieOptions } from 'express'
import { validate } from '../../shared/middleware/validate'
import { byBodyEmail, byIp, rateLimit } from '../../shared/lib/rate-limit'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { logger } from '../../shared/lib/logger'
import { unauthorized } from '../../shared/lib/http-error'
import {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  setupPasswordSchema,
  changePasswordSchema,
} from '@agencyos/validation'
import { clientGate } from '../../shared/middleware/client-gate'
import * as authService from './auth.service'

export const authRouter = Router()

const FIFTEEN_MINUTES = 15 * 60 * 1000
const ONE_HOUR = 60 * 60 * 1000
const loginIpLimit = rateLimit({ max: 30, windowMs: FIFTEEN_MINUTES, key: byIp })
const loginEmailLimit = rateLimit({ max: 10, windowMs: FIFTEEN_MINUTES, key: byBodyEmail })
const refreshLimit = rateLimit({ max: 120, windowMs: FIFTEEN_MINUTES, key: byIp })
const passwordResetIpLimit = rateLimit({ max: 20, windowMs: ONE_HOUR, key: byIp })
const passwordResetEmailLimit = rateLimit({ max: 5, windowMs: ONE_HOUR, key: byBodyEmail })

const refreshCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000,
})

authRouter.post(
  '/login',
  loginIpLimit,
  loginEmailLimit,
  validate(loginSchema),
  async (req: Request, res: Response) => {
    const { accessToken, refreshToken, user } = await authService.login(
      req.body.email,
      req.body.password,
    )
    res.cookie('refreshToken', refreshToken, refreshCookieOptions())
    res.json({ accessToken, user })
  },
)

authRouter.post('/refresh', refreshLimit, async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken
  if (!token) throw unauthorized('UNAUTHORIZED', 'No refresh token')

  const { accessToken, refreshToken } = await authService.refreshSession(token)
  res.cookie('refreshToken', refreshToken, refreshCookieOptions())
  res.json({ accessToken })
})

authRouter.get(
  '/me',
  authenticate,
  clientGate({ allow: 'both' }),
  async (req: AuthRequest, res: Response) => {
    res.json({ user: await authService.currentUser(req.user!.userId) })
  },
)

authRouter.post(
  '/logout',
  authenticate,
  clientGate({ allow: 'both' }),
  async (req: AuthRequest, res: Response) => {
    const endpoint = (req.body?.endpointOrToken as string | undefined) ?? null
    await authService.logout(req.cookies?.refreshToken, req.user!.userId, endpoint)
    res.clearCookie('refreshToken')
    res.json({ message: 'Logged out' })
  },
)

authRouter.post(
  '/forgot-password',
  passwordResetIpLimit,
  passwordResetEmailLimit,
  validate(forgotPasswordSchema),
  (req: Request, res: Response) => {
    // Always succeed immediately so response time and body don't reveal which emails exist
    res.json({ message: 'If that email is registered, you will receive a reset link shortly.' })
    authService
      .requestPasswordReset(req.body.email)
      .catch((err: unknown) => logger.error({ err }, 'forgot-password failed'))
  },
)

authRouter.post(
  '/reset-password',
  passwordResetIpLimit,
  validate(resetPasswordSchema),
  async (req: Request, res: Response) => {
    await authService.resetPassword(req.body.token, req.body.newPassword)
    res.json({ message: 'Password updated. Please log in.' })
  },
)

authRouter.post(
  '/setup-password',
  passwordResetIpLimit,
  validate(setupPasswordSchema),
  async (req: Request, res: Response) => {
    await authService.setupPassword(req.body)
    res.status(201).json({ message: 'Account created. Please log in.' })
  },
)

authRouter.post(
  '/change-password',
  authenticate,
  clientGate({ allow: 'both' }),
  validate(changePasswordSchema),
  async (req: AuthRequest, res: Response) => {
    await authService.changePassword(
      req.user!.userId,
      req.body.currentPassword,
      req.body.newPassword,
    )
    res.json({ message: 'Password changed successfully' })
  },
)
