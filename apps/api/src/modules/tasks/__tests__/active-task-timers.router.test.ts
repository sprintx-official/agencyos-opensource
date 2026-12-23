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
  activeTaskTimer: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  },
  timeEntry: {
    create: vi.fn(),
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
  prismaMock.task.findFirst.mockResolvedValue({
    id: 'task-1',
    projectId: 'project-1',
    deliverableId: 'deliverable-1',
    assignedToId: '22222222-2222-4222-8222-222222222222',
  })
})

describe('active task timers router', () => {
  it('starts a server-side running timer for the current user', async () => {
    prismaMock.activeTaskTimer.findUnique.mockResolvedValueOnce(null)
    prismaMock.activeTaskTimer.create.mockResolvedValueOnce({
      id: 'timer-1',
      taskId: 'task-1',
      userId: '22222222-2222-4222-8222-222222222222',
      startedAt: new Date('2026-07-16T08:00:00.000Z'),
      user: { id: '22222222-2222-4222-8222-222222222222' },
      task: { id: 'task-1', title: 'Task', projectId: 'project-1', deliverableId: 'deliverable-1' },
    })

    const res = await fetch(`${base}/tasks/task-1/time-entries/timer/start`, {
      method: 'POST',
      headers: { 'x-user-id': '22222222-2222-4222-8222-222222222222', 'x-role': 'BUILDER' },
    })

    expect(res.status).toBe(201)
    expect(prismaMock.activeTaskTimer.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          taskId: 'task-1',
          userId: '22222222-2222-4222-8222-222222222222',
        }),
      }),
    )
  })

  it('does not start timers for soft-deleted tasks', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce(null)

    const res = await fetch(`${base}/tasks/task-1/time-entries/timer/start`, {
      method: 'POST',
      headers: { 'x-user-id': '22222222-2222-4222-8222-222222222222', 'x-role': 'BUILDER' },
    })

    expect(res.status).toBe(404)
    expect(prismaMock.task.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'task-1', deletedAt: null } }),
    )
    expect(prismaMock.activeTaskTimer.create).not.toHaveBeenCalled()
  })

  it('returns the existing timer identity when a new timer conflicts', async () => {
    prismaMock.activeTaskTimer.findUnique.mockResolvedValueOnce({
      id: 'timer-existing',
      taskId: 'task-existing',
      userId: '22222222-2222-4222-8222-222222222222',
      startedAt: new Date('2026-07-16T08:00:00.000Z'),
      task: { deletedAt: null },
    })

    const res = await fetch(`${base}/tasks/task-1/time-entries/timer/start`, {
      method: 'POST',
      headers: { 'x-user-id': '22222222-2222-4222-8222-222222222222', 'x-role': 'BUILDER' },
    })

    expect(res.status).toBe(409)
    expect(await res.json()).toMatchObject({
      data: {
        id: 'timer-existing',
        taskId: 'task-existing',
        startedAt: '2026-07-16T08:00:00.000Z',
      },
    })
  })

  it('replaces an orphaned timer whose task was soft-deleted', async () => {
    prismaMock.activeTaskTimer.findUnique.mockResolvedValueOnce({
      id: 'timer-orphaned',
      taskId: 'task-deleted',
      userId: '22222222-2222-4222-8222-222222222222',
      startedAt: new Date('2026-07-16T08:00:00.000Z'),
      task: { deletedAt: new Date('2026-07-16T09:00:00.000Z') },
    })
    prismaMock.activeTaskTimer.create.mockResolvedValueOnce({
      id: 'timer-new',
      taskId: 'task-1',
      userId: '22222222-2222-4222-8222-222222222222',
      startedAt: new Date('2026-07-16T10:00:00.000Z'),
      user: { id: '22222222-2222-4222-8222-222222222222' },
      task: { id: 'task-1', title: 'Task' },
    })

    const res = await fetch(`${base}/tasks/task-1/time-entries/timer/start`, {
      method: 'POST',
      headers: { 'x-user-id': '22222222-2222-4222-8222-222222222222', 'x-role': 'BUILDER' },
    })

    expect(res.status).toBe(201)
    expect(prismaMock.activeTaskTimer.delete).toHaveBeenCalledWith({
      where: { id: 'timer-orphaned' },
    })
  })

  it('lets HR stop a member timer and converts it into a time entry', async () => {
    vi.setSystemTime(new Date('2026-07-16T10:00:00.000Z'))
    prismaMock.activeTaskTimer.findFirst.mockResolvedValueOnce({
      id: 'timer-1',
      taskId: 'task-1',
      userId: '22222222-2222-4222-8222-222222222222',
      startedAt: new Date('2026-07-16T08:00:00.000Z'),
    })
    prismaMock.timeEntry.create.mockResolvedValueOnce({
      id: 'entry-1',
      taskId: 'task-1',
      userId: '22222222-2222-4222-8222-222222222222',
      hours: 2,
      user: {
        id: '22222222-2222-4222-8222-222222222222',
        firstName: 'Bob',
        lastName: 'Owner',
      },
    })

    const res = await fetch(`${base}/tasks/task-1/time-entries/timer/stop`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-user-id': '44444444-4444-4444-8444-444444444444',
        'x-role': 'HR',
      },
      body: JSON.stringify({ userId: '22222222-2222-4222-8222-222222222222' }),
    })

    expect(res.status).toBe(201)
    expect(prismaMock.timeEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          taskId: 'task-1',
          userId: '22222222-2222-4222-8222-222222222222',
          hours: 2,
        }),
      }),
    )
    expect(prismaMock.activeTaskTimer.delete).toHaveBeenCalledWith({ where: { id: 'timer-1' } })
    expect(serviceMock.logTaskActivity).toHaveBeenCalledWith(
      '44444444-4444-4444-8444-444444444444',
      'task-1',
      'CREATED',
      'Logged 2h from timer for Bob Owner',
      expect.objectContaining({ userId: '22222222-2222-4222-8222-222222222222' }),
    )
    vi.useRealTimers()
  })
})
