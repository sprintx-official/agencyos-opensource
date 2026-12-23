import express, { type NextFunction, type Request, type Response } from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { TaskScopeError } from '../tasks.scope'

const serviceMock = vi.hoisted(() => ({ createTask: vi.fn() }))

vi.mock('../tasks.service', () => ({ createTask: serviceMock.createTask }))
vi.mock('../../../shared/middleware/auth', () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    ;(req as Request & { user: { userId: string; role: string } }).user = {
      userId: 'owner-1',
      role: 'OWNER',
    }
    next()
  },
}))
vi.mock('../../../shared/middleware/roles', () => ({
  requireRole: () => (_req: Request, _res: Response, next: NextFunction) => next(),
}))
vi.mock('../../../shared/middleware/validate', () => ({
  validate: () => (_req: Request, _res: Response, next: NextFunction) => next(),
}))
vi.mock('../../../shared/middleware/client-gate', () => ({
  clientGate: () => (_req: Request, _res: Response, next: NextFunction) => next(),
}))
vi.mock('../../../shared/middleware/sign-avatars', () => ({
  withSignedAvatars: async <T>(value: T) => value,
}))
vi.mock('../../../shared/lib/logger', () => ({
  logger: {
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { taskRouter } = await import('../tasks.router')
  const app = express()
  app.use(express.json())
  app.use('/tasks', taskRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
})

describe('task creation errors', () => {
  it('returns the closed-deliverable conflict message', async () => {
    serviceMock.createTask.mockRejectedValue(
      new TaskScopeError(
        'DELIVERABLE_CLOSED',
        'Tasks cannot be created in completed or cancelled deliverables',
      ),
    )

    const response = await fetch(`${base}/tasks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'New task',
        assignedToId: 'builder-1',
        deliverableId: '11111111-1111-4111-8111-111111111111',
      }),
    })

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'DELIVERABLE_CLOSED',
        message: 'Tasks cannot be created in completed or cancelled deliverables',
      },
    })
  })
})
