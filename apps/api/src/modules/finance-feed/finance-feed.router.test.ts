import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Prisma } from '@prisma/client'

const mocks = vi.hoisted(() => ({
  verifyPat: vi.fn(),
  findMany: vi.fn(),
}))

vi.mock('../personal-access-tokens/pat.service', () => ({ verifyPat: mocks.verifyPat }))
vi.mock('../../shared/lib/prisma', () => ({
  prisma: { deliverable: { findMany: mocks.findMany } },
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { financeFeedRouter } = await import('./finance-feed.router')
  const app = express()
  app.use('/finance-feed', financeFeedRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/finance-feed`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.findMany.mockResolvedValue([])
})

const verified = (role: string, scopes: string[]) => ({
  pat: { id: 'pat-1', userId: 'user-1', scopes },
  user: { id: 'user-1', role },
})

const get = (path: string, token?: string) =>
  fetch(`${base}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })

describe('GET /finance-feed/deliverables', () => {
  it('rejects requests without a valid token', async () => {
    mocks.verifyPat.mockResolvedValue(null)
    expect((await get('/deliverables')).status).toBe(401)
    expect((await get('/deliverables', 'agos_pat_bad')).status).toBe(401)
    expect(mocks.findMany).not.toHaveBeenCalled()
  })

  it('rejects tokens without finance:read or not owned by an OWNER', async () => {
    mocks.verifyPat.mockResolvedValueOnce(verified('OWNER', ['bd:read']))
    expect((await get('/deliverables', 'agos_pat_x')).status).toBe(403)
    mocks.verifyPat.mockResolvedValueOnce(verified('BD', ['bd:read', 'finance:read']))
    expect((await get('/deliverables', 'agos_pat_x')).status).toBe(403)
    expect(mocks.findMany).not.toHaveBeenCalled()
  })

  it('returns newest deliverables with account, numeric money and a clamped limit', async () => {
    mocks.verifyPat.mockResolvedValue(verified('OWNER', ['bd:read', 'finance:read']))
    mocks.findMany.mockResolvedValue([
      {
        id: 'd1',
        name: 'Milestone 1',
        billingType: 'FIXED',
        budget: new Prisma.Decimal('1250.50'),
        tip: null,
        bookingMonth: new Date('2026-09-01T00:00:00Z'),
        orderAcceptedOn: null,
        realDeadline: null,
        platformOrderId: 'UP-1',
        orderType: 'NEW',
        createdAt: new Date('2026-09-02T00:00:00Z'),
        project: {
          id: 'p1',
          name: 'Website',
          account: { id: 'a1', name: 'Acme', country: 'US', email: null },
        },
        salesChannel: { name: 'Acme Upwork', platform: 'UPWORK' },
      },
    ])

    const res = await get('/deliverables?q=%20acme%20&limit=500', 'agos_pat_ok')

    expect(res.status).toBe(200)
    const body = (await res.json()) as { data: unknown[] }
    expect(body.data[0]).toMatchObject({
      id: 'd1',
      budget: 1250.5,
      tip: null,
      project: { id: 'p1', name: 'Website' },
      account: { id: 'a1', name: 'Acme', country: 'US' },
      salesChannel: { platform: 'UPWORK' },
    })
    const args = mocks.findMany.mock.calls[0][0]
    expect(args.take).toBe(100)
    expect(args.orderBy).toEqual({ createdAt: 'desc' })
    expect(JSON.stringify(args.where)).toContain('"contains":"acme"')
  })
})
