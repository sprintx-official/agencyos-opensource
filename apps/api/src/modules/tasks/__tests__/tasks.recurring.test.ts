import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => {
  const mock = {
    project: { findFirst: vi.fn() },
    task: { create: vi.fn() },
    activityLog: { create: vi.fn() },
    $transaction: vi.fn(),
  }
  mock.$transaction.mockImplementation((callback: (tx: typeof mock) => unknown) => callback(mock))
  return mock
})

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))

import { maybeSpawnRecurring } from '../tasks.recurring'

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.$transaction.mockImplementation((callback: (tx: typeof prismaMock) => unknown) =>
    callback(prismaMock),
  )
  prismaMock.task.create.mockResolvedValue({ id: 'next-task' })
  prismaMock.activityLog.create.mockResolvedValue({ id: 'activity-1' })
})

describe('maybeSpawnRecurring', () => {
  it('records system creation activity in the new task transaction', async () => {
    const nextTaskId = await maybeSpawnRecurring({
      id: 'source-task',
      title: 'Weekly report',
      description: null,
      dueDate: new Date('2026-08-21T00:00:00.000Z'),
      startDate: null,
      priority: 'MEDIUM',
      assignedToId: 'assignee-1',
      assignedById: 'owner-1',
      projectId: null,
      accountId: null,
      deliverableId: null,
      timeEstimate: null,
      releaseNotes: null,
      demoRecordingUrl: null,
      recurringInterval: 'WEEKLY',
    })

    expect(nextTaskId).toBe('next-task')
    expect(prismaMock.activityLog.create).toHaveBeenCalledWith({
      data: {
        userId: null,
        action: 'CREATED',
        entityType: 'TASK',
        entityId: 'next-task',
        description: 'Created task "Weekly report" automatically from recurring task',
        metadata: { sourceTaskId: 'source-task', system: true },
      },
    })
    expect(prismaMock.$transaction).toHaveBeenCalledOnce()
  })

  it('shifts the spawn due date with UTC arithmetic across a month boundary', async () => {
    await maybeSpawnRecurring({
      id: 'source-task',
      title: 'Daily standup',
      description: null,
      dueDate: new Date('2026-10-31T00:00:00.000Z'),
      startDate: null,
      priority: 'MEDIUM',
      assignedToId: 'assignee-1',
      assignedById: 'owner-1',
      projectId: null,
      accountId: null,
      deliverableId: null,
      timeEstimate: null,
      releaseNotes: null,
      demoRecordingUrl: null,
      recurringInterval: 'DAILY',
    })

    const createArgs = prismaMock.task.create.mock.calls[0][0] as { data: { dueDate: Date } }
    expect(createArgs.data.dueDate.toISOString()).toBe('2026-11-01T00:00:00.000Z')
  })
})
