import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const BD_ID = '11111111-1111-1111-1111-111111111111'
const OTHER_BD_ID = '22222222-2222-2222-2222-222222222222'

const prismaMock = vi.hoisted(() => ({
  salesChannel: { findMany: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const channels = [
  {
    id: 'own-channel',
    name: 'Own channel',
    type: 'PROFILE',
    platform: 'UPWORK',
    status: 'ACTIVE',
    ownerId: BD_ID,
    owner: { id: BD_ID, firstName: 'Own', lastName: 'BD', avatarUrl: null },
  },
  {
    id: 'team-channel',
    name: 'Team channel',
    type: 'GIG',
    platform: 'FIVERR',
    status: 'ACTIVE',
    ownerId: OTHER_BD_ID,
    owner: { id: OTHER_BD_ID, firstName: 'Team', lastName: 'BD', avatarUrl: null },
  },
]

let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { salesChannelRouter } = await import('./sales-channels.router')
  const app = express()
  app.use(express.json())
  app.use('/sales-channels', salesChannelRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/sales-channels`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.salesChannel.findMany.mockImplementation(async ({ where }) =>
    channels.filter((channel) => !where.ownerId || channel.ownerId === where.ownerId),
  )
})

describe('sales channel list access', () => {
  it('shows BD users channels owned by another teammate', async () => {
    const response = await fetch(base, {
      headers: { authorization: `Bearer ${generateAccessToken({ userId: BD_ID, role: 'BD' })}` },
    })

    expect(response.status).toBe(200)
    const body = (await response.json()) as { data: Array<{ id: string }> }
    expect(body.data.map((channel) => channel.id)).toEqual(['own-channel', 'team-channel'])
  })

  it('rejects BD interns', async () => {
    const response = await fetch(base, {
      headers: {
        authorization: `Bearer ${generateAccessToken({ userId: BD_ID, role: 'BD_INTERN' })}`,
      },
    })

    expect(response.status).toBe(403)
  })
})
