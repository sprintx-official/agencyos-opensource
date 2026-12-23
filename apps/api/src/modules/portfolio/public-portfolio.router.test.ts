import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { PortfolioServiceError } from './portfolio.service'

const service = vi.hoisted(() => ({
  listPublicPortfolio: vi.fn(),
  getPublicCaseStudy: vi.fn(),
}))

vi.mock('./portfolio-public.service', async (load) => {
  const actual = await load<typeof import('./portfolio-public.service')>()
  return { ...actual, ...service }
})

let server: http.Server
let base: string

beforeAll(async () => {
  const { publicPortfolioRouter } = await import('./public-portfolio.router')
  const app = express()
  app.use('/public/portfolio', publicPortfolioRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => new Promise<void>((resolve) => server.close(() => resolve())))

beforeEach(() => {
  vi.clearAllMocks()
  delete process.env.PORTFOLIO_PUBLIC_API_KEY
  service.listPublicPortfolio.mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
  })
  service.getPublicCaseStudy.mockResolvedValue({
    visibility: 'PUBLIC',
    data: { slug: 'northwind' },
  })
})

afterEach(() => {
  delete process.env.PORTFOLIO_PUBLIC_API_KEY
})

describe('public portfolio router', () => {
  it('stays open without a configured key and sets the public cache policy', async () => {
    const response = await fetch(`${base}/public/portfolio?page=1&limit=100`)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe(
      'public, s-maxage=60, stale-while-revalidate=300',
    )
    expect(response.headers.get('vary')).toContain('x-portfolio-key')
    expect(service.listPublicPortfolio).toHaveBeenCalledWith(1, 100, { includePrivate: false })
  })

  it('passes featured and taxonomy filters to the service', async () => {
    await fetch(`${base}/public/portfolio?featured=true&industry=Real%20Estate&service=AI`)

    expect(service.listPublicPortfolio).toHaveBeenCalledWith(1, 100, {
      includePrivate: false,
      featured: true,
      terms: expect.objectContaining({ industry: 'Real Estate', service: 'AI' }),
    })
  })

  it('rejects unknown list filters', async () => {
    expect((await fetch(`${base}/public/portfolio?sort=title`)).status).toBe(400)
  })

  it('ignores includePrivate when no key is configured', async () => {
    await fetch(`${base}/public/portfolio?includePrivate=true`)

    expect(service.listPublicPortfolio).toHaveBeenCalledWith(1, 100, { includePrivate: false })
  })

  it('requires the build key once one is configured', async () => {
    process.env.PORTFOLIO_PUBLIC_API_KEY = 'build-secret'

    expect((await fetch(`${base}/public/portfolio`)).status).toBe(401)
    expect(
      (await fetch(`${base}/public/portfolio`, { headers: { 'x-portfolio-key': 'wrong' } })).status,
    ).toBe(401)
    expect((await fetch(`${base}/public/portfolio/northwind`)).status).toBe(401)
    expect(service.listPublicPortfolio).not.toHaveBeenCalled()

    const ok = await fetch(`${base}/public/portfolio`, {
      headers: { 'x-portfolio-key': 'build-secret' },
    })
    expect(ok.status).toBe(200)
  })

  it('includes private entries only for a verified build key', async () => {
    process.env.PORTFOLIO_PUBLIC_API_KEY = 'build-secret'

    const response = await fetch(`${base}/public/portfolio?includePrivate=true`, {
      headers: { 'x-portfolio-key': 'build-secret' },
    })

    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(service.listPublicPortfolio).toHaveBeenCalledWith(1, 100, { includePrivate: true })
  })

  it('returns a case study by public slug and passes the share token through', async () => {
    const response = await fetch(`${base}/public/portfolio/northwind?token=abc`)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ data: { slug: 'northwind' } })
    expect(service.getPublicCaseStudy).toHaveBeenCalledWith('northwind', 'abc')
  })

  it('does not cache private case studies publicly', async () => {
    service.getPublicCaseStudy.mockResolvedValue({ visibility: 'PRIVATE', data: {} })

    const response = await fetch(`${base}/public/portfolio/secret-project?token=abc`)

    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('returns 404 for unknown slugs and 400 for malformed ones', async () => {
    service.getPublicCaseStudy.mockRejectedValue(
      new PortfolioServiceError('NOT_FOUND', 'Case study not found'),
    )

    expect((await fetch(`${base}/public/portfolio/missing`)).status).toBe(404)
    expect((await fetch(`${base}/public/portfolio/Bad_Slug`)).status).toBe(400)
  })
})
