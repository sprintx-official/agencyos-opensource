import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ list: vi.fn(), update: vi.fn() }))
vi.mock('../attendance-tracking.service', () => ({
  listAttendanceTracking: mocks.list,
  updateAttendanceTracking: mocks.update,
}))
process.env.JWT_SECRET = 'tracking-test-secret'
process.env.JWT_REFRESH_SECRET = 'tracking-refresh-secret'
let server: http.Server, base: string
let token: typeof import('../../../shared/lib/tokens').generateAccessToken
const id = '11111111-1111-4111-8111-111111111111'
beforeAll(async () => {
  const { authenticate } = await import('../../../shared/middleware/auth')
  ;({ generateAccessToken: token } = await import('../../../shared/lib/tokens'))
  const { attendanceTrackingRouter } = await import('../attendance-tracking.router')
  const app = express()
  app.use(express.json())
  app.use(authenticate)
  app.use(attendanceTrackingRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/tracking`
})
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})
beforeEach(() => {
  vi.clearAllMocks()
  mocks.list.mockResolvedValue([])
  mocks.update.mockResolvedValue({ id, attendanceTracked: false })
})
const headers = (role: string) => ({
  authorization: `Bearer ${token({ userId: id, role })}`,
  'content-type': 'application/json',
})
it.each(['HR', 'OWNER'])('lets %s read and update attendance tracking', async (role) => {
  expect((await fetch(base, { headers: headers(role) })).status).toBe(200)
  expect(
    (
      await fetch(`${base}/${id}`, {
        method: 'PATCH',
        headers: headers(role),
        body: JSON.stringify({ attendanceTracked: false }),
      })
    ).status,
  ).toBe(200)
  expect(mocks.update).toHaveBeenCalledWith(id, id, false)
})
it.each(['BUILDER', 'TEAM_LEAD', 'BD', 'BD_INTERN', 'CLIENT'])(
  'denies %s read and write access',
  async (role) => {
    expect((await fetch(base, { headers: headers(role) })).status).toBe(403)
    expect(
      (
        await fetch(`${base}/${id}`, {
          method: 'PATCH',
          headers: headers(role),
          body: '{"attendanceTracked":false}',
        })
      ).status,
    ).toBe(403)
    expect(mocks.update).not.toHaveBeenCalled()
  },
)
it('rejects anonymous access, invalid IDs, and non-boolean preferences', async () => {
  expect((await fetch(base)).status).toBe(401)
  expect(
    (
      await fetch(`${base}/${id}`, {
        method: 'PATCH',
        headers: headers('HR'),
        body: '{"attendanceTracked":"false"}',
      })
    ).status,
  ).toBe(400)
  expect(
    (
      await fetch(`${base}/bad`, {
        method: 'PATCH',
        headers: headers('HR'),
        body: '{"attendanceTracked":false}',
      })
    ).status,
  ).toBe(400)
  expect(mocks.update).not.toHaveBeenCalled()
})
it('returns not found for excluded targets', async () => {
  mocks.update.mockResolvedValue(null)
  expect(
    (
      await fetch(`${base}/${id}`, {
        method: 'PATCH',
        headers: headers('HR'),
        body: '{"attendanceTracked":false}',
      })
    ).status,
  ).toBe(404)
})
