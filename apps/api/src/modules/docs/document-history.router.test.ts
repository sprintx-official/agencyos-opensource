import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  canAccessDoc: vi.fn(),
  listVersionHistory: vi.fn(),
  getVersionHistorySelection: vi.fn(),
  restoreVersion: vi.fn(),
}))

vi.mock('./docs.service', () => ({ canAccessDoc: mocks.canAccessDoc }))
vi.mock('../version-history/version-history.service', () => ({
  listVersionHistory: mocks.listVersionHistory,
  getVersionHistorySelection: mocks.getVersionHistorySelection,
  restoreVersion: mocks.restoreVersion,
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { documentHistoryRouter } = await import('./document-history.router')
  const app = express()
  app.use(express.json())
  app.use('/docs/:docId/history', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'BUILDER',
    }
    next()
  })
  app.use('/docs/:docId/history', documentHistoryRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.canAccessDoc.mockResolvedValue({ allowed: true, permission: 'EDIT' })
  mocks.listVersionHistory.mockResolvedValue({ data: [], nextCursor: null })
  mocks.restoreVersion.mockResolvedValue({ revisionId: 'restored' })
})

describe('document history router', () => {
  it('denies a view-only collaborator', async () => {
    mocks.canAccessDoc.mockResolvedValue({ allowed: true, permission: 'VIEW' })

    const response = await fetch(`${base}/docs/doc-1/history`)

    expect(response.status).toBe(403)
    expect(mocks.listVersionHistory).not.toHaveBeenCalled()
  })

  it('lists history for an editor with validated defaults', async () => {
    const response = await fetch(`${base}/docs/doc-1/history`)

    expect(response.status).toBe(200)
    expect(mocks.listVersionHistory).toHaveBeenCalledWith(
      { kind: 'DOCUMENT', id: 'doc-1' },
      { limit: 25 },
    )
  })

  it('restores a parent-scoped revision for an editor', async () => {
    const response = await fetch(`${base}/docs/doc-1/history/revision-1/restore`, {
      method: 'POST',
    })

    expect(response.status).toBe(200)
    expect(mocks.restoreVersion).toHaveBeenCalledWith({
      subject: { kind: 'DOCUMENT', id: 'doc-1' },
      revisionId: 'revision-1',
      actorId: 'user-1',
    })
  })
})
