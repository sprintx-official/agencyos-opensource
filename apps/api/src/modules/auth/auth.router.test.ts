import cookieParser from 'cookie-parser'
import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  revokedRefreshToken: {
    findUnique: vi.fn(),
    findFirst: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
  },
  pushSubscription: { deleteMany: vi.fn() },
}))

vi.mock('../../shared/lib/avatar', () => ({ signAvatarUrl: vi.fn().mockResolvedValue(null) }))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../shared/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken
let generateRefreshToken: typeof import('../../shared/lib/tokens').generateRefreshToken

beforeAll(async () => {
  ;({ generateAccessToken, generateRefreshToken } = await import('../../shared/lib/tokens'))
  const { authRouter } = await import('./auth.router')
  const { errorHandler } = await import('../../shared/middleware/error-handler')
  const app = express()
  app.use(express.json())
  app.use(cookieParser())
  app.use('/auth', authRouter)
  app.use(errorHandler)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  const port = (server.address() as AddressInfo).port
  base = `http://127.0.0.1:${port}/auth`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.user.findUnique.mockResolvedValue({
    id: 'user-1',
    role: 'OWNER',
    status: 'ACTIVE',
  })
  prismaMock.revokedRefreshToken.findUnique.mockResolvedValue(null)
  prismaMock.revokedRefreshToken.create.mockResolvedValue({})
  prismaMock.revokedRefreshToken.deleteMany.mockResolvedValue({ count: 0 })
})

type TokenBody = { accessToken?: string; refreshToken?: string }

async function json(res: Response): Promise<TokenBody> {
  return (await res.json()) as TokenBody
}

function post(path: string, cookie?: string, authorization?: string): Promise<Response> {
  const headers = new Headers()
  if (cookie) headers.set('cookie', cookie)
  if (authorization) headers.set('authorization', authorization)
  return fetch(`${base}${path}`, { method: 'POST', headers })
}

describe('auth refresh and logout routes', () => {
  it('identifies a consumed refresh token without clearing the cookie', async () => {
    prismaMock.revokedRefreshToken.findUnique.mockResolvedValueOnce({
      tokenHash: 'consumed',
    })
    const token = generateRefreshToken({ userId: 'user-1', role: 'OWNER' })

    const res = await post('/refresh', `refreshToken=${token}`)

    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      error: { code: 'REFRESH_TOKEN_REVOKED', message: 'Token revoked' },
    })
    expect(res.headers.get('set-cookie')).toBeNull()
  })

  it('rejects a refresh token from an ended session', async () => {
    prismaMock.revokedRefreshToken.findFirst.mockResolvedValueOnce({ id: 'marker' })
    const token = generateRefreshToken({ userId: 'user-1', role: 'OWNER' })

    const res = await post('/refresh', `refreshToken=${token}`)

    expect(res.status).toBe(401)
    expect(prismaMock.revokedRefreshToken.create).not.toHaveBeenCalled()
  })

  it('rejects a concurrently consumed refresh token without rotating it', async () => {
    prismaMock.revokedRefreshToken.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    )
    const token = generateRefreshToken({ userId: 'user-1', role: 'OWNER' })

    const res = await post('/refresh', `refreshToken=${token}`)

    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      error: { code: 'REFRESH_TOKEN_REVOKED', message: 'Token revoked' },
    })
    expect(res.headers.get('set-cookie')).toBeNull()
  })

  it.each(['revocation lookup', 'revocation insert', 'user lookup'] as const)(
    'returns 500 without clearing the cookie when the %s fails',
    async (failure) => {
      const databaseError = new Error(`${failure} unavailable`)
      if (failure === 'revocation lookup') {
        prismaMock.revokedRefreshToken.findUnique.mockRejectedValueOnce(databaseError)
      } else if (failure === 'revocation insert') {
        prismaMock.revokedRefreshToken.create.mockRejectedValueOnce(databaseError)
      } else {
        prismaMock.user.findUnique.mockRejectedValueOnce(databaseError)
      }
      const token = generateRefreshToken({ userId: 'user-1', role: 'OWNER' })

      const res = await post('/refresh', `refreshToken=${token}`)

      expect(res.status).toBe(500)
      expect(await res.json()).toEqual({
        error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
      })
      expect(res.headers.get('set-cookie')).toBeNull()
      if (failure !== 'revocation insert') {
        expect(prismaMock.revokedRefreshToken.create).not.toHaveBeenCalled()
      }
    },
  )

  it('clears and revokes the refresh token on explicit logout', async () => {
    const refreshToken = generateRefreshToken({ userId: 'user-1', role: 'OWNER' })
    const accessToken = generateAccessToken({ userId: 'user-1', role: 'OWNER' })

    const res = await post('/logout', `refreshToken=${refreshToken}`, `Bearer ${accessToken}`)

    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toContain('refreshToken=;')
    expect(prismaMock.revokedRefreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tokenHash: expect.any(String),
        userId: 'user-1',
        expiresAt: expect.any(Date),
      }),
    })
  })
})

describe('refresh token transport', () => {
  it('a cookie refresh does not expose the refresh token in the body', async () => {
    const token = generateRefreshToken({ userId: 'user-1', role: 'OWNER' })

    const res = await post('/refresh', `refreshToken=${token}`)

    expect(res.status).toBe(200)
    expect((await json(res)).refreshToken).toBeUndefined()
  })
})
