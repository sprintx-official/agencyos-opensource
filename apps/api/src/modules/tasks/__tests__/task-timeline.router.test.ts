import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listTaskTimeline: vi.fn(),
  sign: vi.fn(async <T>(value: T) => value),
}))

vi.mock('../task-timeline.service', () => ({ listTaskTimeline: mocks.listTaskTimeline }))
vi.mock('../../../shared/middleware/sign-avatars', () => ({
  withSignedAvatars: mocks.sign,
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { taskTimelineRouter } = await import('../task-timeline.router')
  const app = express()
  app.use('/tasks/:id/timeline', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'BUILDER',
    }
    next()
  })
  app.use('/tasks/:id/timeline', taskTimelineRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.listTaskTimeline.mockResolvedValue({ events: [], nextCursor: null })
})

describe('task timeline router', () => {
  it('uses all and ten events by default', async () => {
    const response = await fetch(`${base}/tasks/task-1/timeline`)

    expect(response.status).toBe(200)
    expect(mocks.listTaskTimeline).toHaveBeenCalledWith('task-1', {
      filter: 'all',
      limit: 10,
      cursor: undefined,
      viewerId: 'user-1',
      viewerRole: 'BUILDER',
    })
    expect(mocks.sign).toHaveBeenCalled()
  })

  it('accepts filter and cursor while capping the requested limit', async () => {
    const response = await fetch(
      `${base}/tasks/task-1/timeline?filter=comments&limit=999&cursor=cursor-1`,
    )

    expect(response.status).toBe(200)
    expect(mocks.listTaskTimeline).toHaveBeenCalledWith('task-1', {
      filter: 'comments',
      limit: 50,
      cursor: 'cursor-1',
      viewerId: 'user-1',
      viewerRole: 'BUILDER',
    })
  })

  it('rejects an unknown filter before querying', async () => {
    const response = await fetch(`${base}/tasks/task-1/timeline?filter=files`)

    expect(response.status).toBe(400)
    expect(mocks.listTaskTimeline).not.toHaveBeenCalled()
  })

  it('returns a validation error for an invalid cursor', async () => {
    mocks.listTaskTimeline.mockRejectedValueOnce(new Error('Invalid timeline cursor'))

    const response = await fetch(`${base}/tasks/task-1/timeline?cursor=bad`)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid timeline cursor' },
    })
  })
})
