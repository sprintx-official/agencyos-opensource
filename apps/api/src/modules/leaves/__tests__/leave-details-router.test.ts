import express, { type Request, type Response, type NextFunction } from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ details: vi.fn() }))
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
vi.mock('../../../shared/lib/prisma', () => ({ prisma: {} }))
vi.mock('../leave-history', () => ({ getLeaveDetails: mocks.details }))
vi.mock('../leaves.notifications', () => ({}))
import { LeaveError } from '../leaves.service'
import { leavesRouter } from '../leaves.router'
let server: http.Server, base: string
const id = '11111111-1111-4111-8111-111111111111'
beforeAll(async () => {
  const app = express()
  app.use('/leaves', leavesRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/leaves/requests`
})
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})
beforeEach(() => {
  vi.clearAllMocks()
  mocks.details.mockResolvedValue({ request: { id }, history: [], actorNames: {} })
})
const headers = (role: string) => ({ 'x-test-role': role })
it.each(['OWNER', 'HR'])('allows %s to read request details', async (role) => {
  const response = await fetch(`${base}/${id}`, { headers: headers(role) })
  expect(response.status).toBe(200)
  expect(mocks.details).toHaveBeenCalledWith(id)
})
it.each(['BUILDER', 'TEAM_LEAD', 'BD', 'BD_INTERN', 'CLIENT'])(
  'denies %s request details',
  async (role) => {
    expect((await fetch(`${base}/${id}`, { headers: headers(role) })).status).toBe(403)
    expect(mocks.details).not.toHaveBeenCalled()
  },
)
it('denies anonymous requests before accessing any record', async () => {
  expect((await fetch(`${base}/${id}`)).status).toBe(401)
  expect(mocks.details).not.toHaveBeenCalled()
})
it('rejects malformed IDs before accessing any record', async () => {
  expect((await fetch(`${base}/invalid`, { headers: headers('HR') })).status).toBe(400)
  expect(mocks.details).not.toHaveBeenCalled()
})
it('returns not found for a missing request', async () => {
  mocks.details.mockRejectedValue(new LeaveError('NOT_FOUND', 'Request not found'))
  expect((await fetch(`${base}/${id}`, { headers: headers('HR') })).status).toBe(404)
})
