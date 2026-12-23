import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  taskChecklistItem: {
    count: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  $transaction: vi.fn(),
}))

const serviceMock = vi.hoisted(() => ({
  logTaskActivity: vi.fn(),
}))

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: prismaMock,
}))

vi.mock('../tasks.service', () => ({
  logTaskActivity: serviceMock.logTaskActivity,
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { checklistRouter } = await import('../checklist.router')
  const app = express()
  app.use(express.json())
  app.use('/tasks/:id/checklist', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'BUILDER',
    }
    next()
  })
  app.use('/tasks/:id/checklist', checklistRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.$transaction.mockResolvedValue([])
  prismaMock.taskChecklistItem.findFirst.mockResolvedValue(null)
  prismaMock.taskChecklistItem.findMany.mockResolvedValue([])
})

describe('checklist router access scoping', () => {
  it('records checklist renames in task activity', async () => {
    prismaMock.taskChecklistItem.findFirst.mockResolvedValue({
      id: '11111111-1111-1111-8111-111111111111',
      title: 'Old title',
    })
    prismaMock.taskChecklistItem.update.mockResolvedValue({
      id: '11111111-1111-1111-8111-111111111111',
      title: 'New title',
    })

    const res = await fetch(`${base}/tasks/task-1/checklist/11111111-1111-1111-8111-111111111111`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'New title' }),
    })

    expect(res.status).toBe(200)
    expect(serviceMock.logTaskActivity).toHaveBeenCalledWith(
      'user-1',
      'task-1',
      'UPDATED',
      'Renamed checklist item from "Old title" to "New title"',
    )
  })

  it('records checklist reordering in task activity', async () => {
    const items = [
      { id: '11111111-1111-1111-8111-111111111111', order: 0 },
      { id: '22222222-2222-2222-8222-222222222222', order: 1 },
    ]
    prismaMock.taskChecklistItem.findMany.mockResolvedValue(items)

    const res = await fetch(`${base}/tasks/task-1/checklist/reorder`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items }),
    })

    expect(res.status).toBe(200)
    expect(serviceMock.logTaskActivity).toHaveBeenCalledWith(
      'user-1',
      'task-1',
      'UPDATED',
      'Reordered checklist',
    )
  })

  it('rejects updating a checklist item from another task', async () => {
    const res = await fetch(`${base}/tasks/task-1/checklist/item-1`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Updated' }),
    })

    expect(res.status).toBe(404)
    expect(prismaMock.taskChecklistItem.update).not.toHaveBeenCalled()
  })

  it('rejects deleting a checklist item from another task', async () => {
    const res = await fetch(`${base}/tasks/task-1/checklist/item-1`, {
      method: 'DELETE',
    })

    expect(res.status).toBe(404)
    expect(prismaMock.taskChecklistItem.delete).not.toHaveBeenCalled()
  })

  it('rejects reordering checklist items that do not belong to the task', async () => {
    prismaMock.taskChecklistItem.findMany.mockResolvedValue([{ id: 'item-1' }])

    const res = await fetch(`${base}/tasks/task-1/checklist/reorder`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items: [
          { id: '11111111-1111-1111-8111-111111111111', order: 0 },
          { id: '22222222-2222-2222-8222-222222222222', order: 1 },
        ],
      }),
    })

    expect(res.status).toBe(404)
    expect(prismaMock.$transaction).not.toHaveBeenCalled()
  })
})
