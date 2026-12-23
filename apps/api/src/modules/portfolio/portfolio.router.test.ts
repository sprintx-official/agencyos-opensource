import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  listPortfolioEntries: vi.fn(),
  getPortfolioEntry: vi.fn(),
  createPortfolioEntry: vi.fn(),
  updatePortfolioEntry: vi.fn(),
  archivePortfolioEntry: vi.fn(),
  publishPortfolioEntry: vi.fn(),
  reorderPortfolioEntries: vi.fn(),
  createPortfolioTerm: vi.fn(),
  listPortfolioTerms: vi.fn(),
}))

vi.mock('./portfolio.service', async (load) => {
  const actual = await load<typeof import('./portfolio.service')>()
  return { ...actual, ...service }
})

process.env.JWT_SECRET = 'portfolio-test-secret'
process.env.JWT_REFRESH_SECRET = 'portfolio-refresh-secret'

let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { portfolioRouter } = await import('./portfolio.router')
  const app = express()
  app.use(express.json())
  app.use('/portfolio', portfolioRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => new Promise<void>((resolve) => server.close(() => resolve())))

beforeEach(() => {
  vi.clearAllMocks()
  service.listPortfolioEntries.mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 50, total: 0 },
  })
  service.listPortfolioTerms.mockResolvedValue([])
})

function token(role: string) {
  return generateAccessToken({ userId: '11111111-1111-4111-8111-111111111111', role })
}

describe('portfolio routers', () => {
  it('allows OWNER and BD management but rejects other roles', async () => {
    for (const role of ['OWNER', 'BD', 'BD_INTERN']) {
      expect(
        (await fetch(`${base}/portfolio`, { headers: { authorization: `Bearer ${token(role)}` } }))
          .status,
      ).toBe(200)
    }
    for (const role of ['BUILDER', 'HR', 'CLIENT']) {
      expect(
        (await fetch(`${base}/portfolio`, { headers: { authorization: `Bearer ${token(role)}` } }))
          .status,
      ).toBe(403)
    }
  })

  it('rejects malformed creates before calling the service', async () => {
    const response = await fetch(`${base}/portfolio`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token('OWNER')}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ title: '' }),
    })

    expect(response.status).toBe(400)
    expect(service.createPortfolioEntry).not.toHaveBeenCalled()
  })

  it('validates gallery reorders and alt text edits before touching the service', async () => {
    const headers = {
      authorization: `Bearer ${token('OWNER')}`,
      'content-type': 'application/json',
    }
    const id = '11111111-1111-4111-8111-111111111111'
    const reorder = await fetch(`${base}/portfolio/${id}/gallery/reorder`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ assetIds: [] }),
    })
    const alt = await fetch(`${base}/portfolio/${id}/assets/item/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ altText: '' }),
    })

    expect(reorder.status).toBe(400)
    expect(alt.status).toBe(400)
  })

  it('returns reusable taxonomy terms to portfolio managers', async () => {
    const response = await fetch(`${base}/portfolio/terms`, {
      headers: { authorization: `Bearer ${token('BD')}` },
    })

    expect(response.status).toBe(200)
    expect(service.listPortfolioTerms).toHaveBeenCalledTimes(1)
  })
})
