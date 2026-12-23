import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const BD_ID = '11111111-1111-4111-8111-111111111111'
const CHANNEL_ID = '22222222-2222-4222-8222-222222222222'
const ANALYTICS_ID = '33333333-3333-4333-8333-333333333333'

const prismaMock = vi.hoisted(() => ({
  salesChannel: {
    findFirst: vi.fn(),
  },
  channelAnalytics: {
    findMany: vi.fn(),
    count: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const analytics = [
  {
    id: ANALYTICS_ID,
    channelId: CHANNEL_ID,
    date: new Date('2026-08-18'),
    impressions: 1_000,
    clicks: 12,
    conversions: 1,
    spend: '10.50',
    metadata: null,
    createdById: BD_ID,
    createdAt: new Date('2026-08-18'),
    updatedAt: new Date('2026-08-18'),
  },
]

let server: http.Server
let base: string
let authHeaders: { authorization: string }

beforeAll(async () => {
  const { generateAccessToken } = await import('../../shared/lib/tokens')
  const { salesChannelRouter } = await import('./sales-channels.router')
  const { errorHandler } = await import('../../shared/middleware/error-handler')
  authHeaders = {
    authorization: `Bearer ${generateAccessToken({ userId: BD_ID, role: 'BD' })}`,
  }

  const app = express()
  app.use(express.json())
  app.use('/sales-channels', salesChannelRouter)
  app.use(errorHandler)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/sales-channels`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.salesChannel.findFirst.mockResolvedValue({ id: CHANNEL_ID })
  prismaMock.channelAnalytics.findMany.mockResolvedValue(analytics)
  prismaMock.channelAnalytics.count.mockResolvedValue(41)
  prismaMock.channelAnalytics.findFirst.mockResolvedValue(analytics[0])
  prismaMock.channelAnalytics.update.mockResolvedValue(analytics[0])
})

describe('sales channel analytics entries', () => {
  it('returns the requested page within the selected date range', async () => {
    const response = await fetch(
      `${base}/${CHANNEL_ID}/analytics/entries?startDate=2026-08-01&endDate=2026-08-19&page=2&limit=20`,
      { headers: authHeaders },
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      data: [{ id: ANALYTICS_ID, clicks: 12 }],
      pagination: { page: 2, limit: 20, total: 41, totalPages: 3 },
    })
    expect(prismaMock.channelAnalytics.findMany).toHaveBeenCalledWith({
      where: {
        channelId: CHANNEL_ID,
        date: {
          gte: new Date('2026-08-01'),
          lte: new Date('2026-08-19'),
        },
      },
      orderBy: { date: 'desc' },
      skip: 20,
      take: 20,
    })
  })

  it('does not expose entries for an inaccessible channel', async () => {
    prismaMock.salesChannel.findFirst.mockResolvedValue(null)

    const response = await fetch(`${base}/${CHANNEL_ID}/analytics/entries`, {
      headers: authHeaders,
    })

    expect(response.status).toBe(404)
    expect(prismaMock.channelAnalytics.findMany).not.toHaveBeenCalled()
  })
})

describe('sales channel analytics entry edits', () => {
  it('updates an entry that belongs to the channel', async () => {
    const response = await fetch(`${base}/${CHANNEL_ID}/analytics/${ANALYTICS_ID}`, {
      method: 'PATCH',
      headers: { ...authHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({ clicks: 8 }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ data: { id: ANALYTICS_ID } })
    expect(prismaMock.channelAnalytics.findFirst).toHaveBeenCalledWith({
      where: { id: ANALYTICS_ID, channelId: CHANNEL_ID },
    })
    expect(prismaMock.channelAnalytics.update).toHaveBeenCalledWith({
      where: { id: ANALYTICS_ID },
      data: { clicks: 8 },
    })
  })

  it('converts an edited date to the persisted date type', async () => {
    const response = await fetch(`${base}/${CHANNEL_ID}/analytics/${ANALYTICS_ID}`, {
      method: 'PATCH',
      headers: { ...authHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({ date: '2026-08-17' }),
    })

    expect(response.status).toBe(200)
    expect(prismaMock.channelAnalytics.update).toHaveBeenCalledWith({
      where: { id: ANALYTICS_ID },
      data: { date: new Date('2026-08-17') },
    })
  })

  it('does not update an entry from another channel', async () => {
    prismaMock.channelAnalytics.findFirst.mockResolvedValue(null)

    const response = await fetch(`${base}/${CHANNEL_ID}/analytics/${ANALYTICS_ID}`, {
      method: 'PATCH',
      headers: { ...authHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({ clicks: 8 }),
    })

    expect(response.status).toBe(404)
    expect(prismaMock.channelAnalytics.update).not.toHaveBeenCalled()
  })

  it('reports a duplicate analytics date as a conflict', async () => {
    prismaMock.channelAnalytics.update.mockRejectedValue({ code: 'P2002' })

    const response = await fetch(`${base}/${CHANNEL_ID}/analytics/${ANALYTICS_ID}`, {
      method: 'PATCH',
      headers: { ...authHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({ date: '2026-08-17' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error: { code: 'CONFLICT', message: 'Analytics already exists for this date' },
    })
  })
})
