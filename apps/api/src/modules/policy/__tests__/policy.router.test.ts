import express, { type NextFunction, type Request, type Response } from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const policyVersion = {
    findMany: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  }
  return { policyVersion, tx: { policyVersion, $queryRaw: vi.fn() } }
})
vi.mock('../../../shared/middleware/auth', () => ({
  authenticate: (req: Request & { user?: unknown }, res: Response, next: NextFunction) => {
    const role = req.header('x-test-role')
    if (!role) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED' } })
      return
    }
    req.user = { userId: 'actor', role }
    next()
  },
}))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    policyVersion: mocks.policyVersion,
    $transaction: async (run: (tx: typeof mocks.tx) => unknown) => run(mocks.tx),
  },
}))

import { errorHandler } from '../../../shared/middleware/error-handler'
import { setPolicyVersions } from '../../../shared/lib/policy'
import { policyRouter } from '../policy.router'

let server: http.Server, base: string

beforeAll(async () => {
  const app = express()
  app.use(express.json())
  app.use('/policy', policyRouter)
  app.use(errorHandler)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/policy`
})
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})
beforeEach(() => {
  vi.clearAllMocks()
  setPolicyVersions([])
  mocks.policyVersion.findMany.mockResolvedValue([])
})

const call = (role: string, path = '', method = 'GET', body?: unknown) =>
  fetch(`${base}${path}`, {
    method,
    headers: { 'x-test-role': role, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
const change = { changes: { defaultGraceMinutes: 5 } }
const id = '11111111-1111-4111-8111-111111111111'

describe('company rules API', () => {
  it.each(['BUILDER', 'TEAM_LEAD', 'BD', 'BD_MANAGER', 'BD_INTERN', 'CLIENT'])(
    'refuses %s every write and the history',
    async (role) => {
      expect((await call(role, '', 'PATCH', change)).status).toBe(403)
      expect((await call(role, '/history')).status).toBe(403)
      expect((await call(role, `/history/${id}`, 'DELETE')).status).toBe(403)
      expect(mocks.policyVersion.create).not.toHaveBeenCalled()
      expect(mocks.policyVersion.updateMany).not.toHaveBeenCalled()
    },
  )

  it('lets team members read the rules but not clients', async () => {
    const response = await call('BUILDER')
    expect(response.status).toBe(200)
    expect(
      ((await response.json()) as { data: { values: Record<string, unknown> } }).data.values
        .defaultGraceMinutes,
    ).toBe(20)
    expect((await call('CLIENT')).status).toBe(403)
  })

  it.each(['OWNER', 'HR'])('records who made a change and the old value for %s', async (role) => {
    expect((await call(role, '', 'PATCH', change)).status).toBe(200)
    expect(mocks.policyVersion.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        createdById: 'actor',
        changes: { defaultGraceMinutes: 5 },
        previous: { defaultGraceMinutes: 20 },
      }),
    })
  })

  it.each([
    ['an out-of-range value', { changes: { defaultGraceMinutes: 500 } }, 'VALIDATION_ERROR'],
    ['a past effective date', { ...change, effectiveFrom: '2000-01-01' }, 'PAST_EFFECTIVE_DATE'],
    ['a value that is already set', { changes: { defaultGraceMinutes: 20 } }, 'NO_CHANGES'],
    [
      'a shift ending before it starts',
      { changes: { defaultShiftEnd: '08:00' } },
      'INVALID_SHIFT_HOURS',
    ],
  ])('rejects %s', async (_name, body, code) => {
    const response = await call('HR', '', 'PATCH', body)
    expect(response.status).toBe(400)
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe(code)
    expect(mocks.policyVersion.create).not.toHaveBeenCalled()
  })

  it('cancels only changes that have not started', async () => {
    mocks.policyVersion.updateMany.mockResolvedValue({ count: 0 })
    expect((await call('HR', `/history/${id}`, 'DELETE')).status).toBe(404)
    expect(mocks.policyVersion.updateMany.mock.calls[0][0].where.effectiveFrom).toHaveProperty('gt')
  })
})
