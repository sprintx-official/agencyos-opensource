import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ getReport: vi.fn() }))
vi.mock('../attendance-yearly.service', () => ({ getYearlyAttendance: mocks.getReport }))
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'
const actorId = '11111111-1111-4111-8111-111111111111'
const targetId = '22222222-2222-4222-8222-222222222222'
let server: http.Server
let baseUrl: string
let generateAccessToken: typeof import('../../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../../shared/lib/tokens'))
  const { attendanceRouter } = await import('../attendance.router')
  const app = express()
  app.use('/attendance', attendanceRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/attendance/year`
})
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})
beforeEach(() => {
  vi.clearAllMocks()
  mocks.getReport.mockResolvedValue({ year: 2026 })
})
function headers(role: string) {
  return { authorization: `Bearer ${generateAccessToken({ userId: actorId, role })}` }
}

describe('yearly attendance access', () => {
  it('returns an employee own report by default', async () => {
    const response = await fetch(`${baseUrl}?year=2026`, { headers: headers('BUILDER') })
    expect(response.status).toBe(200)
    expect(mocks.getReport).toHaveBeenCalledWith(actorId, 2026)
  })
  it.each(['HR', 'OWNER'])('allows %s to select another employee', async (role) => {
    const response = await fetch(`${baseUrl}?year=2026&userId=${targetId}`, {
      headers: headers(role),
    })
    expect(response.status).toBe(200)
    expect(mocks.getReport).toHaveBeenCalledWith(targetId, 2026)
  })
  it.each(['BUILDER', 'TEAM_LEAD', 'BD'])(
    'blocks %s from reading another employee',
    async (role) => {
      const response = await fetch(`${baseUrl}?year=2026&userId=${targetId}`, {
        headers: headers(role),
      })
      expect(response.status).toBe(403)
      expect(mocks.getReport).not.toHaveBeenCalled()
    },
  )
  it('requires authentication and blocks clients', async () => {
    expect((await fetch(`${baseUrl}?year=2026`)).status).toBe(401)
    expect((await fetch(`${baseUrl}?year=2026`, { headers: headers('CLIENT') })).status).toBe(403)
    expect(mocks.getReport).not.toHaveBeenCalled()
  })
  it.each(['', '?year=nope', '?year=2026.5', '?year=1999', '?year=2101', '?year=2026&userId=bad'])(
    'rejects invalid params %s',
    async (query) => {
      expect((await fetch(`${baseUrl}${query}`, { headers: headers('HR') })).status).toBe(400)
      expect(mocks.getReport).not.toHaveBeenCalled()
    },
  )
  it('returns 404 for missing members or clients', async () => {
    mocks.getReport.mockResolvedValue(null)
    expect(
      (await fetch(`${baseUrl}?year=2026&userId=${targetId}`, { headers: headers('HR') })).status,
    ).toBe(404)
  })
})
