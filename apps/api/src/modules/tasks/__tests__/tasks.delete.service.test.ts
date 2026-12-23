import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => {
  const mock = {
    task: { findFirst: vi.fn(), update: vi.fn() },
    activeTaskTimer: { deleteMany: vi.fn() },
    activityLog: { create: vi.fn() },
    $transaction: vi.fn(),
  }
  mock.$transaction.mockImplementation((callback: (tx: typeof mock) => unknown) => callback(mock))
  return mock
})

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../../shared/lib/team-access', () => ({
  teamLedAssigneeWhere: vi.fn(() => ({ assignedToId: 'team-member' })),
}))

import { deleteTask } from '../tasks.delete.service'

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.$transaction.mockImplementation((callback: (tx: typeof prismaMock) => unknown) =>
    callback(prismaMock),
  )
  prismaMock.task.findFirst.mockResolvedValue({ id: 'task-1', title: 'Quarterly review' })
  prismaMock.activeTaskTimer.deleteMany.mockResolvedValue({ count: 0 })
  prismaMock.task.update.mockResolvedValue({ id: 'task-1' })
  prismaMock.activityLog.create.mockResolvedValue({ id: 'activity-1' })
})

describe('deleteTask', () => {
  it('records the deleting user and task title in the soft-delete transaction', async () => {
    await deleteTask({ userId: 'owner-1', role: 'OWNER' }, 'task-1')

    expect(prismaMock.activityLog.create).toHaveBeenCalledWith({
      data: {
        userId: 'owner-1',
        action: 'DELETED',
        entityType: 'TASK',
        entityId: 'task-1',
        description: 'Deleted task "Quarterly review"',
        metadata: {},
      },
    })
    expect(prismaMock.$transaction).toHaveBeenCalledOnce()
  })

  it('clears a running timer when its task is soft-deleted', async () => {
    await deleteTask({ userId: 'owner-1', role: 'OWNER' }, 'task-1')

    expect(prismaMock.activeTaskTimer.deleteMany).toHaveBeenCalledWith({
      where: { taskId: 'task-1' },
    })
    expect(prismaMock.task.update).toHaveBeenCalledWith({
      where: { id: 'task-1' },
      data: { deletedAt: expect.any(Date) },
    })
  })
})
