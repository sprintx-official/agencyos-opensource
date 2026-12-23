import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  sign: vi.fn(async <T>(value: T) => value),
}))

vi.mock('./opportunity-timeline.service', () => ({ listOpportunityTimeline: mocks.list }))
vi.mock('../../shared/middleware/sign-avatars', () => ({ withSignedAvatars: mocks.sign }))

let server: http.Server
let base: string

beforeAll(async () => {
  const { opportunityTimelineRouter } = await import('./opportunity-timeline.router')
  const app = express()
  app.use('/opportunities/:id/timeline', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'BD',
    }
    next()
  })
  app.use('/opportunities/:id/timeline', opportunityTimelineRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.list.mockResolvedValue({ events: [], nextCursor: null })
})

describe('opportunity timeline router', () => {
  it('passes filters and capped cursor pagination to the service', async () => {
    const response = await fetch(
      `${base}/opportunities/opportunity-1/timeline?filter=comments&limit=999&cursor=next`,
    )

    expect(response.status).toBe(200)
    expect(mocks.list).toHaveBeenCalledWith('opportunity-1', {
      filter: 'comments',
      limit: 50,
      cursor: 'next',
      viewerId: 'user-1',
      viewerRole: 'BD',
    })
  })

  it('rejects invalid filters before querying', async () => {
    const response = await fetch(`${base}/opportunities/opportunity-1/timeline?filter=files`)

    expect(response.status).toBe(400)
    expect(mocks.list).not.toHaveBeenCalled()
  })

  it('maps malformed cursors to a validation response', async () => {
    mocks.list.mockRejectedValueOnce(new Error('Invalid timeline cursor'))

    const response = await fetch(`${base}/opportunities/opportunity-1/timeline?cursor=bad`)

    expect(response.status).toBe(400)
  })
})
