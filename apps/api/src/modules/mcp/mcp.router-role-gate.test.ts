import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import express, { type NextFunction, type Response } from 'express'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const server = vi.hoisted(() => ({ buildServer: vi.fn() }))

vi.mock('../../shared/lib/prisma', () => ({ prisma: {} }))
vi.mock('./mcp.server', () => server)
vi.mock('./mcp.auth', () => ({
  requireMcpAuth: (
    req: { headers: Record<string, string>; mcp?: unknown },
    _res: Response,
    next: NextFunction,
  ) => {
    req.mcp = {
      pat: { id: 'pat-1', userId: 'user-1', scopes: ['bd:read'] },
      user: { id: 'user-1', role: req.headers['x-test-role'] },
      bearerKind: 'pat',
    }
    next()
  },
}))

import { mcpRouter } from './mcp.router'

let http: Server
let baseUrl: string

beforeAll(async () => {
  const app = express()
  app.use(express.json())
  app.use('/mcp', mcpRouter)
  await new Promise<void>((resolve) => {
    http = app.listen(0, '127.0.0.1', () => resolve())
  })
  baseUrl = `http://127.0.0.1:${(http.address() as AddressInfo).port}/mcp`
})

afterAll(async () => {
  await new Promise<void>((resolve) => http.close(() => resolve()))
})

beforeEach(() => {
  server.buildServer.mockReset()
  server.buildServer.mockReturnValue({ connect: vi.fn().mockRejectedValue(new Error('stop')) })
})

function post(role: string) {
  return fetch(baseUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-test-role': role },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  })
}

describe('MCP endpoint role gate', () => {
  it.each(['CLIENT'])('refuses %s with 403 before building a server', async (role) => {
    const res = await post(role)
    expect(res.status).toBe(403)
    const body = (await res.json()) as { error: { code: string } }
    expect(body.error.code).toBe('FORBIDDEN')
    expect(server.buildServer).not.toHaveBeenCalled()
  })

  it.each(['OWNER', 'HR', 'BD', 'BD_INTERN', 'BUILDER', 'TEAM_LEAD'])(
    'lets %s through',
    async (role) => {
      const res = await post(role)
      expect(res.status).not.toBe(403)
      expect(server.buildServer).toHaveBeenCalledWith(expect.objectContaining({ role }))
    },
  )
})
