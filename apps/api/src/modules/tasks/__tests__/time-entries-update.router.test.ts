import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  task: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
  },
  team: {
    findFirst: vi.fn(),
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
  const port = (server.address() as AddressInfo).port
  base = `http://127.0.0.1:${port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.timeEntry.create.mockReset()
  serviceMock.findAccessibleTask.mockResolvedValue({ id: 'task-1' })
})

describe('time entries router updates', () => {
  it('allows a team lead to update their own task time entry', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce({
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
      assignedToId: '55555555-5555-4555-8555-555555555555',
    })
    prismaMock.timeEntry.findFirst.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '55555555-5555-4555-8555-555555555555',
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
    })
    prismaMock.team.findFirst.mockResolvedValueOnce({ id: '88888888-8888-4888-8888-888888888888' })
    prismaMock.timeEntry.update.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '55555555-5555-4555-8555-555555555555',
      hours: 2,
      user: { id: '55555555-5555-4555-8555-555555555555' },
    })

    const res = await fetch(`${base}/tasks/task-1/time-entries/entry-1`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        'x-role': 'BUILDER',
        'x-user-id': '55555555-5555-4555-8555-555555555555',
      },
      body: JSON.stringify({
        hours: 2,
        date: '2026-07-09',
        description: 'Adjusted',
      }),
    })
    expect(res.status).toBe(200)
    expect(prismaMock.timeEntry.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'entry-1' },
        data: expect.objectContaining({
          hours: 2,
          date: new Date('2026-07-09'),
          description: 'Adjusted',
        }),
      }),
    )
  })

  it('blocks managers from moving time entries to a user not assigned to the task', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce({
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
      assignedToId: '22222222-2222-4222-8222-222222222222',
    })
    prismaMock.timeEntry.findFirst.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '22222222-2222-4222-8222-222222222222',
    })

    const res = await fetch(`${base}/tasks/task-1/time-entries/entry-1`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        'x-role': 'OWNER',
        'x-user-id': '77777777-7777-4777-8777-777777777777',
      },
      body: JSON.stringify({
        userId: '33333333-3333-4333-8333-333333333333',
        hours: 2,
      }),
    })

    expect(res.status).toBe(403)
    expect(prismaMock.timeEntry.update).not.toHaveBeenCalled()
  })

  it('allows managers to update task time entries created by another user', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce({
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
      assignedToId: '22222222-2222-4222-8222-222222222222',
    })
    prismaMock.timeEntry.findFirst.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '99999999-9999-4999-8999-999999999999',
    })
    prismaMock.timeEntry.update.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '99999999-9999-4999-8999-999999999999',
      hours: 2,
      user: { id: '99999999-9999-4999-8999-999999999999' },
    })

    const res = await fetch(`${base}/tasks/task-1/time-entries/entry-1`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        'x-role': 'OWNER',
        'x-user-id': '77777777-7777-4777-8777-777777777777',
      },
      body: JSON.stringify({ hours: 2 }),
    })
    expect(res.status).toBe(200)
    expect(prismaMock.timeEntry.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'entry-1' },
        data: expect.objectContaining({ hours: 2 }),
      }),
    )
  })

  it('blocks team leads from updating entries owned by users outside their team', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce({
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
      assignedToId: '22222222-2222-4222-8222-222222222222',
    })
    prismaMock.timeEntry.findFirst.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '99999999-9999-4999-8999-999999999999',
    })
    prismaMock.team.findFirst.mockResolvedValueOnce(null)
    const res = await fetch(`${base}/tasks/task-1/time-entries/entry-1`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        'x-role': 'BUILDER',
        'x-user-id': '55555555-5555-4555-8555-555555555555',
      },
      body: JSON.stringify({ hours: 2 }),
    })
    expect(res.status).toBe(403)
    expect(prismaMock.team.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          members: { some: { userId: '99999999-9999-4999-8999-999999999999' } },
        }),
      }),
    )
    expect(prismaMock.timeEntry.update).not.toHaveBeenCalled()
  })
})
