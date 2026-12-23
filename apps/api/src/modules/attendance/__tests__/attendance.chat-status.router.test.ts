import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getTeamMemberChatStatus: vi.fn(),
}))

vi.mock('../attendance.chat-status.service', () => ({
  getTeamMemberChatStatus: mocks.getTeamMemberChatStatus,
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma: {} }))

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
  app.use('/api/v1/attendance', attendanceRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/attendance`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getTeamMemberChatStatus.mockResolvedValue('ON_LEAVE')
})

function authorization(role: string): { authorization: string } {
  return { authorization: `Bearer ${generateAccessToken({ userId: actorId, role })}` }
}

describe('GET /api/v1/attendance/users/:userId/today-status', () => {
  it('returns only the current public attendance status for an active team member', async () => {
    const response = await fetch(`${baseUrl}/users/${targetId}/today-status`, {
      headers: authorization('BUILDER'),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ data: { status: 'ON_LEAVE' } })
  })

  it('allows a null status when the member has no public attendance badge yet', async () => {
    mocks.getTeamMemberChatStatus.mockResolvedValue(null)

    const response = await fetch(`${baseUrl}/users/${targetId}/today-status`, {
      headers: authorization('TEAM_LEAD'),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ data: { status: null } })
  })

  it('returns 404 when the target is not an active team member', async () => {
    mocks.getTeamMemberChatStatus.mockResolvedValue(undefined)

    const response = await fetch(`${baseUrl}/users/${targetId}/today-status`, {
      headers: authorization('HR'),
    })

    expect(response.status).toBe(404)
  })

  it('requires authentication', async () => {
    const response = await fetch(`${baseUrl}/users/${targetId}/today-status`)

    expect(response.status).toBe(401)
  })

  it('keeps the public attendance status unavailable to client accounts', async () => {
    const response = await fetch(`${baseUrl}/users/${targetId}/today-status`, {
      headers: authorization('CLIENT'),
    })

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({
      error: { code: 'CLIENT_BLOCKED', message: 'This route is for team members only.' },
    })
  })
})
