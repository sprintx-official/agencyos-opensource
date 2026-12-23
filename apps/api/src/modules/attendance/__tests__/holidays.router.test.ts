import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}))
vi.mock('../holidays.service', () => ({
  listHolidays: mocks.list,
  createHoliday: mocks.create,
  updateHoliday: mocks.update,
  deleteHoliday: mocks.remove,
}))
process.env.JWT_SECRET = 'holiday-test-secret'
process.env.JWT_REFRESH_SECRET = 'holiday-refresh-secret'
const actorId = '11111111-1111-4111-8111-111111111111'
let server: http.Server, baseUrl: string
let token: typeof import('../../../shared/lib/tokens').generateAccessToken
beforeAll(async () => {
  ;({ generateAccessToken: token } = await import('../../../shared/lib/tokens'))
  const { holidaysRouter } = await import('../holidays.router')
  const { authenticate } = await import('../../../shared/middleware/auth')
  const app = express()
  app.use(express.json())
  app.use('/attendance', authenticate, holidaysRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/attendance/holidays`
})
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})
beforeEach(() => {
  vi.clearAllMocks()
  mocks.list.mockResolvedValue([])
  mocks.create.mockResolvedValue({ id: 'holiday' })
  mocks.update.mockResolvedValue({ id: 'holiday' })
  mocks.remove.mockResolvedValue({ id: 'holiday' })
})
const headers = (role: string) => ({
  authorization: `Bearer ${token({ userId: actorId, role })}`,
  'content-type': 'application/json',
})
describe('company holiday management access', () => {
  it.each(['HR', 'OWNER'])(
    'allows %s to manage holidays with fractional allowances',
    async (role) => {
      expect((await fetch(baseUrl, { headers: headers(role) })).status).toBe(200)
      const body = { name: 'Tour', date: '2026-11-02', days: 0.5, userIds: [actorId] }
      expect(
        (
          await fetch(baseUrl, {
            method: 'POST',
            headers: headers(role),
            body: JSON.stringify(body),
          })
        ).status,
      ).toBe(201)
      expect(mocks.create).toHaveBeenCalledWith(body, actorId)
    },
  )
  it.each(['BUILDER', 'TEAM_LEAD', 'CLIENT'])(
    'blocks %s for all management operations',
    async (role) => {
      for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
        expect(
          (
            await fetch(
              `${baseUrl}${method === 'PATCH' || method === 'DELETE' ? '/holiday' : ''}`,
              { method, headers: headers(role) },
            )
          ).status,
        ).toBe(403)
      }
      expect(mocks.create).not.toHaveBeenCalled()
      expect(mocks.list).not.toHaveBeenCalled()
    },
  )
  it('requires authentication and rejects arbitrary fractions', async () => {
    expect((await fetch(baseUrl)).status).toBe(401)
    expect(
      (
        await fetch(baseUrl, {
          method: 'POST',
          headers: headers('HR'),
          body: JSON.stringify({ name: 'Tour', date: '2026-11-02', days: 0.25 }),
        })
      ).status,
    ).toBe(400)
    expect(mocks.create).not.toHaveBeenCalled()
  })
})
