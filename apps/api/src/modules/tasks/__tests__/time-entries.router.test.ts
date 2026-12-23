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
async function createEntry(
  role: string,
  task: { projectId: string | null; deliverableId: string | null; assignedToId?: string },
  body: Record<string, unknown> = {},
  actorId = '11111111-1111-1111-1111-111111111111',
) {
  prismaMock.task.findFirst.mockResolvedValueOnce({ assignedToId: actorId, ...task })
  prismaMock.timeEntry.create.mockResolvedValueOnce({
    id: 'entry-1',
    taskId: 'task-1',
    hours: 1.5,
    userId: body.userId ?? actorId,
    user: {
      id: body.userId ?? actorId,
      firstName: body.userId ? 'Bob' : 'Henry',
      lastName: body.userId ? 'Owner' : 'Brooks',
    },
  })

  return fetch(`${base}/tasks/task-1/time-entries`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-role': role,
      'x-user-id': actorId,
    },
    body: JSON.stringify({
      hours: 1.5,
      date: '2026-07-08T10:00:00.000Z',
      ...body,
    }),
  })
}
describe('time entries router', () => {
  it('blocks builders when the task is missing a project', async () => {
    const res = await createEntry('BUILDER', {
      projectId: null,
      deliverableId: 'deliverable-1',
    })
    expect(res.status).toBe(403)
    expect(prismaMock.timeEntry.create).not.toHaveBeenCalled()
  })

  it('blocks builders when the task is missing a deliverable', async () => {
    const res = await createEntry('BUILDER', {
      projectId: 'project-1',
      deliverableId: null,
    })
    expect(res.status).toBe(403)
    expect(prismaMock.timeEntry.create).not.toHaveBeenCalled()
  })

  it('allows builders when the task has both project and deliverable', async () => {
    const res = await createEntry('BUILDER', {
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
    })

    expect(res.status).toBe(201)
    expect(prismaMock.timeEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          projectId: 'project-1',
          deliverableId: 'deliverable-1',
        }),
      }),
    )
  })

  it('keeps non-builders allowed without both links', async () => {
    const res = await createEntry('OWNER', {
      projectId: null,
      deliverableId: null,
    })

    expect(res.status).toBe(201)
    expect(prismaMock.timeEntry.create).toHaveBeenCalled()
  })

  it('allows HR to create time entries for another active team member', async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce({ id: '22222222-2222-4222-8222-222222222222' })

    const res = await createEntry(
      'HR',
      {
        projectId: null,
        deliverableId: null,
        assignedToId: '22222222-2222-4222-8222-222222222222',
      },
      { userId: '22222222-2222-4222-8222-222222222222' },
      '44444444-4444-4444-8444-444444444444',
    )

    expect(res.status).toBe(201)
    expect(prismaMock.timeEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: '22222222-2222-4222-8222-222222222222',
          projectId: null,
          deliverableId: null,
        }),
      }),
    )
    expect(serviceMock.logTaskActivity).toHaveBeenCalledWith(
      '44444444-4444-4444-8444-444444444444',
      'task-1',
      'CREATED',
      'Logged 1.5h for Bob Owner',
      expect.objectContaining({ userId: '22222222-2222-4222-8222-222222222222' }),
    )
  })

  it('allows a team lead to create time entries for their member', async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce({ id: '22222222-2222-4222-8222-222222222222' })
    prismaMock.team.findFirst.mockResolvedValueOnce({ id: '88888888-8888-4888-8888-888888888888' })

    const res = await createEntry(
      'BUILDER',
      {
        projectId: null,
        deliverableId: null,
        assignedToId: '22222222-2222-4222-8222-222222222222',
      },
      { userId: '22222222-2222-4222-8222-222222222222' },
      '55555555-5555-4555-8555-555555555555',
    )

    expect(res.status).toBe(201)
    expect(prismaMock.team.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ teamLeadId: '55555555-5555-4555-8555-555555555555' }),
      }),
    )
    expect(prismaMock.timeEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: '22222222-2222-4222-8222-222222222222' }),
      }),
    )
  })

  it('blocks unrelated users from creating time entries for another member', async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce({ id: '22222222-2222-4222-8222-222222222222' })
    prismaMock.team.findFirst.mockResolvedValueOnce(null)

    const res = await createEntry(
      'BUILDER',
      { projectId: 'project-1', deliverableId: 'deliverable-1' },
      { userId: '22222222-2222-4222-8222-222222222222' },
      '66666666-6666-4666-8666-666666666666',
    )

    expect(res.status).toBe(403)
    expect(prismaMock.timeEntry.create).not.toHaveBeenCalled()
  })

  it('blocks managers from creating time entries for a user not assigned to the task', async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce({ id: '33333333-3333-4333-8333-333333333333' })

    const res = await createEntry(
      'OWNER',
      {
        projectId: null,
        deliverableId: null,
        assignedToId: '22222222-2222-4222-8222-222222222222',
      },
      { userId: '33333333-3333-4333-8333-333333333333' },
      '77777777-7777-4777-8777-777777777777',
    )

    expect(res.status).toBe(403)
    expect(prismaMock.timeEntry.create).not.toHaveBeenCalled()
  })

  it('does not create time entries for soft-deleted tasks', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce(null)

    const res = await fetch(`${base}/tasks/task-1/time-entries`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-role': 'BUILDER',
        'x-user-id': '11111111-1111-1111-1111-111111111111',
      },
      body: JSON.stringify({
        hours: 1.5,
        date: '2026-07-08T10:00:00.000Z',
      }),
    })

    expect(res.status).toBe(404)
    expect(prismaMock.task.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'task-1', deletedAt: null } }),
    )
    expect(prismaMock.timeEntry.create).not.toHaveBeenCalled()
  })
})
