import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => {
  const mock = {
    task: {
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    project: { findFirst: vi.fn() },
    deliverable: { findFirst: vi.fn() },
    account: { findFirst: vi.fn() },
    activityLog: { create: vi.fn() },
    $transaction: vi.fn(),
  }
  mock.$transaction.mockImplementation((callback: (tx: unknown) => unknown) => callback(mock))
  return mock
})

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../../shared/access/project-access', () => ({ checkProjectAccess: vi.fn() }))
vi.mock('../../../shared/lib/team-access', () => ({
  isTeamLeadOfUser: vi.fn().mockResolvedValue(false),
  teamLedAssigneeWhere: vi.fn(),
}))
vi.mock('../tasks.notifications', () => ({ notifyAssignee: vi.fn() }))

import {
  setTaskCollaborationRuntime,
  type TaskCollaborationRuntime,
} from '../task-collaboration-document.service'
import { updateTask } from '../tasks.service'

describe('task REST collaboration routing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setTaskCollaborationRuntime(null)
    prismaMock.$transaction.mockImplementation((callback: (tx: unknown) => unknown) =>
      callback(prismaMock),
    )
    prismaMock.project.findFirst.mockResolvedValue(null)
    prismaMock.deliverable.findFirst.mockResolvedValue(null)
    prismaMock.account.findFirst.mockResolvedValue(null)
    prismaMock.activityLog.create.mockResolvedValue({ id: 'activity-1' })
  })

  it('routes collaborative text through the runtime without double-logging activity', async () => {
    const replaceFields = vi.fn<TaskCollaborationRuntime['replaceFields']>().mockResolvedValue()
    setTaskCollaborationRuntime({ replaceFields })
    prismaMock.task.findFirst.mockResolvedValue({
      id: 'task-1',
      title: 'Task',
      description: '<p>Old description</p>',
      status: 'TODO',
      priority: 'MEDIUM',
      assignedToId: 'builder-1',
      projectId: null,
      accountId: null,
      deliverableId: null,
    })
    prismaMock.task.update.mockResolvedValue({
      id: 'task-1',
      title: 'Task',
      priority: 'HIGH',
    })

    await updateTask({ userId: 'builder-1', role: 'BUILDER' }, 'task-1', {
      priority: 'HIGH',
      description: '<p>API edit</p>',
    })

    expect(prismaMock.task.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { priority: 'HIGH' } }),
    )
    expect(replaceFields).toHaveBeenCalledWith({
      taskId: 'task-1',
      actorId: 'builder-1',
      fields: { description: '<p>API edit</p>' },
    })
    expect(
      prismaMock.activityLog.create.mock.calls.map(
        (call) => (call[0] as { data: { metadata: { field: string } } }).data.metadata.field,
      ),
    ).toEqual(['priority'])
  })
})
