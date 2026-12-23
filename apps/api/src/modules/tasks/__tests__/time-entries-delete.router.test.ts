import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  task: {
    findFirst: vi.fn(),
  },
  team: {
    findFirst: vi.fn(),
  },
  activeTaskTimer: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  },
  timeEntry: {
    findMany: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  user: {
    findFirst: vi.fn(),
  },
}))

const serviceMock = vi.hoisted(() => ({
  logTaskActivity: vi.fn(),
  findAccessibleTask: vi.fn(),
}))

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: prismaMock,
}))

vi.mock('../tasks.service', () => ({
  findAccessibleTask: serviceMock.findAccessibleTask,
  logTaskActivity: serviceMock.logTaskActivity,
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { timeEntriesRouter } = await import('../time-entries.router')
  const app = express()
  app.use(express.json())
  app.use('/tasks/:id/time-entries', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: req.header('x-user-id') ?? '11111111-1111-1111-1111-111111111111',
      role: req.header('x-role') ?? 'BUILDER',
    }
    next()
  })
  app.use('/tasks/:id/time-entries', timeEntriesRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  serviceMock.findAccessibleTask.mockResolvedValue({ id: 'task-1' })
})

describe('time entries delete route', () => {
  it('allows a team lead to delete their own time entry', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce({
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
      assignedToId: '55555555-5555-4555-8555-555555555555',
    })
    prismaMock.timeEntry.findFirst.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '55555555-5555-4555-8555-555555555555',
    })
    prismaMock.team.findFirst.mockResolvedValueOnce({ id: '88888888-8888-4888-8888-888888888888' })
    prismaMock.timeEntry.delete.mockResolvedValueOnce({ id: 'entry-1' })

    const res = await fetch(`${base}/tasks/task-1/time-entries/entry-1`, {
      method: 'DELETE',
      headers: {
        'x-role': 'BUILDER',
        'x-user-id': '55555555-5555-4555-8555-555555555555',
      },
    })

    expect(res.status).toBe(200)
    expect(prismaMock.timeEntry.delete).toHaveBeenCalledWith({ where: { id: 'entry-1' } })
  })

  it('allows a team lead to delete time entries owned by their member', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce({
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
      assignedToId: '22222222-2222-4222-8222-222222222222',
    })
    prismaMock.timeEntry.findFirst.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '99999999-9999-4999-8999-999999999999',
      hours: 12,
    })
    prismaMock.team.findFirst.mockResolvedValueOnce({ id: '88888888-8888-4888-8888-888888888888' })
    prismaMock.timeEntry.delete.mockResolvedValueOnce({ id: 'entry-1' })

    const res = await fetch(`${base}/tasks/task-1/time-entries/entry-1`, {
      method: 'DELETE',
      headers: {
        'x-role': 'BUILDER',
        'x-user-id': '55555555-5555-4555-8555-555555555555',
      },
    })

    expect(res.status).toBe(200)
    expect(prismaMock.timeEntry.delete).toHaveBeenCalledWith({ where: { id: 'entry-1' } })
  })

  it('blocks team leads from deleting entries owned by users outside their team', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce({
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
      assignedToId: '22222222-2222-4222-8222-222222222222',
    })
    prismaMock.timeEntry.findFirst.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '99999999-9999-4999-8999-999999999999',
      hours: 12,
    })
    prismaMock.team.findFirst.mockResolvedValueOnce(null)

    const res = await fetch(`${base}/tasks/task-1/time-entries/entry-1`, {
      method: 'DELETE',
      headers: {
        'x-role': 'BUILDER',
        'x-user-id': '55555555-5555-4555-8555-555555555555',
      },
    })

    expect(res.status).toBe(403)
    expect(prismaMock.team.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          members: { some: { userId: '99999999-9999-4999-8999-999999999999' } },
        }),
      }),
    )
    expect(prismaMock.timeEntry.delete).not.toHaveBeenCalled()
  })
})
