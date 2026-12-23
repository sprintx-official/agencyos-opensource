import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const serviceMock = vi.hoisted(() => ({ findOrCreateDm: vi.fn() }))
const clientAccessMock = vi.hoisted(() => ({ canClientMessageTeamMember: vi.fn() }))
const prismaMock = vi.hoisted(() => ({ projectMember: { findMany: vi.fn() } }))

vi.mock('./dms.service', () => ({ ...serviceMock, getDm: vi.fn() }))
vi.mock('../client-chat/client-chat-access.service', () => clientAccessMock)
vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const CLIENT_ID = '11111111-1111-4111-8111-111111111111'
const TEAM_ID = '22222222-2222-4222-8222-222222222222'
let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { default: dmsRouter } = await import('./dms.router')
  const app = express()
  app.use(express.json())
  app.use('/dms', dmsRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/dms`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.projectMember.findMany.mockResolvedValue([])
})

describe('client DM routes', () => {
  it('rejects creating a DM with an unapproved team member', async () => {
    clientAccessMock.canClientMessageTeamMember.mockResolvedValue(false)

    const response = await fetch(`${base}/with/${TEAM_ID}`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${generateAccessToken({ userId: CLIENT_ID, role: 'CLIENT' })}`,
      },
    })

    expect(response.status).toBe(403)
    expect(serviceMock.findOrCreateDm).not.toHaveBeenCalled()
  })
})
