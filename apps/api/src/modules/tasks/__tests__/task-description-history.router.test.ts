import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findAccessibleTask: vi.fn(),
  canWriteTask: vi.fn(),
  listVersionHistory: vi.fn(),
  getVersionHistorySelection: vi.fn(),
  restoreVersion: vi.fn(),
}))

vi.mock('../tasks.service', () => ({
  findAccessibleTask: mocks.findAccessibleTask,
  canWriteTask: mocks.canWriteTask,
}))
vi.mock('../../version-history/version-history.service', () => ({
  listVersionHistory: mocks.listVersionHistory,
  getVersionHistorySelection: mocks.getVersionHistorySelection,
  restoreVersion: mocks.restoreVersion,
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { taskDescriptionHistoryRouter } = await import('../task-description-history.router')
  const app = express()
  app.use(express.json())
  app.use('/tasks/:id/description-history', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'BUILDER',
    }
    next()
  })
  app.use('/tasks/:id/description-history', taskDescriptionHistoryRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.findAccessibleTask.mockResolvedValue({ id: 'task-1', assignedToId: 'user-1' })
  mocks.canWriteTask.mockResolvedValue(true)
  mocks.listVersionHistory.mockResolvedValue({ data: [], nextCursor: null })
  mocks.restoreVersion.mockResolvedValue({ revisionId: 'restored' })
})

describe('task description history router', () => {
  it('denies an accessible but non-writable task', async () => {
    mocks.canWriteTask.mockResolvedValue(false)

    const response = await fetch(`${base}/tasks/task-1/description-history`)

    expect(response.status).toBe(403)
    expect(mocks.listVersionHistory).not.toHaveBeenCalled()
  })

  it('lists description history for an editor', async () => {
    const response = await fetch(`${base}/tasks/task-1/description-history?limit=10`)

    expect(response.status).toBe(200)
    expect(mocks.listVersionHistory).toHaveBeenCalledWith(
      { kind: 'TASK_DESCRIPTION', id: 'task-1' },
      { limit: 10 },
    )
  })

  it('restores a description revision for an editor', async () => {
    const response = await fetch(`${base}/tasks/task-1/description-history/revision-1/restore`, {
      method: 'POST',
    })

    expect(response.status).toBe(200)
    expect(mocks.restoreVersion).toHaveBeenCalledWith({
      subject: { kind: 'TASK_DESCRIPTION', id: 'task-1' },
      revisionId: 'revision-1',
      actorId: 'user-1',
    })
  })
})
