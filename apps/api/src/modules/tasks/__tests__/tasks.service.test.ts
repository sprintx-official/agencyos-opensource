import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => {
  const mock = {
    task: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    activeTaskTimer: { deleteMany: vi.fn() },
    project: { findFirst: vi.fn() },
    deliverable: { findFirst: vi.fn() },
    account: { findFirst: vi.fn() },
    activityLog: { create: vi.fn() },
    $transaction: vi.fn(),
  }
  mock.$transaction.mockImplementation((cb: (tx: unknown) => unknown) => cb(mock))
  return mock
})

const socketMock = vi.hoisted(() => ({
  checkProjectAccess: vi.fn(),
}))

const teamAccessMock = vi.hoisted(() => ({
  isTeamLeadOfUser: vi.fn(),
  teamLedAssigneeWhere: vi.fn((userId: string) => ({
    assignedTo: {
      teamMemberships: {
        some: {
          team: { teamLeadId: userId, deletedAt: null },
        },
      },
    },
  })),
}))

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: prismaMock,
}))

vi.mock('../../../shared/access/project-access', () => ({
  checkProjectAccess: socketMock.checkProjectAccess,
}))

vi.mock('../../../shared/lib/team-access', () => ({
  isTeamLeadOfUser: teamAccessMock.isTeamLeadOfUser,
  teamLedAssigneeWhere: teamAccessMock.teamLedAssigneeWhere,
}))

import {
  activeProjectTaskFilter,
  createTask,
  getTaskById,
  listTasks,
  taskAccessFilter,
  updateTask,
  updateTaskStatus,
} from '../tasks.service'
import { listTimeLogTaskOptions } from '../tasks.time-log-options.service'
import { TaskScopeError } from '../tasks.scope'

describe('task queries', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.task.findMany.mockResolvedValue([])
    prismaMock.task.count.mockResolvedValue(0)
    prismaMock.task.findFirst.mockResolvedValue(null)
    prismaMock.task.create.mockResolvedValue({
      id: 'task-1',
      title: 'Task',
      assignedToId: null,
      projectId: null,
    })
    prismaMock.task.update.mockResolvedValue({
      id: 'task-1',
      title: 'Task',
      assignedToId: null,
      projectId: null,
    })
    prismaMock.project.findFirst.mockResolvedValue(null)
    prismaMock.deliverable.findFirst.mockResolvedValue(null)
    prismaMock.account.findFirst.mockResolvedValue(null)
    prismaMock.activityLog.create.mockResolvedValue({})
    socketMock.checkProjectAccess.mockResolvedValue(true)
    teamAccessMock.isTeamLeadOfUser.mockResolvedValue(false)
  })

  it('applies the deleted-project guard when listing tasks', async () => {
    await listTasks(
      { userId: 'builder-1', role: 'BUILDER' },
      {
        page: 1,
        limit: 50,
        sortBy: 'createdAt',
      },
    )

    expect(prismaMock.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deletedAt: null,
          AND: expect.arrayContaining([
            activeProjectTaskFilter(),
            taskAccessFilter('builder-1', 'BUILDER'),
          ]),
        }),
      }),
    )
  })

  it('passes backend sort order to the task list query', async () => {
    await listTasks(
      { userId: 'builder-1', role: 'BUILDER' },
      {
        page: 1,
        limit: 50,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      },
    )

    expect(prismaMock.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
      }),
    )
  })

  it('lists member task options for HR time logging', async () => {
    const result = await listTimeLogTaskOptions({ userId: 'hr-1', role: 'HR' }, 'member-1')

    expect(result).toEqual([])
    expect(prismaMock.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          assignedToId: 'member-1',
          deletedAt: null,
        }),
        take: 50,
      }),
    )
  })

  it('applies the deleted-project guard when fetching a task by id', async () => {
    await getTaskById({ userId: 'builder-1', role: 'BUILDER' }, 'task-1')

    expect(prismaMock.task.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'task-1',
          deletedAt: null,
          AND: expect.arrayContaining([
            activeProjectTaskFilter(),
            taskAccessFilter('builder-1', 'BUILDER'),
          ]),
        }),
      }),
    )
  })

  it('normalizes project and account from the selected deliverable on create', async () => {
    prismaMock.deliverable.findFirst.mockResolvedValue({
      projectId: 'project-1',
      project: { accountId: 'account-1' },
    })

    await createTask(
      { userId: 'builder-1', role: 'BUILDER' },
      { title: 'Task', assignedToId: 'builder-1', deliverableId: 'deliverable-1' },
    )

    expect(prismaMock.task.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          projectId: 'project-1',
          accountId: 'account-1',
          deliverableId: 'deliverable-1',
        }),
      }),
    )
  })

  it('persists bug fields when creating a bug task', async () => {
    await createTask(
      { userId: 'builder-1', role: 'BUILDER' },
      {
        title: 'Settings regression',
        assignedToId: 'builder-1',
        type: 'BUG',
        stepsToReproduce: '<p>Open settings</p>',
        reproduceEvidenceUrl: 'https://example.com/reproduce',
        rootCause: '<p>Stale cache</p>',
        howItIsFixed: '<p>Invalidate cache</p>',
        fixedEvidenceUrl: 'https://example.com/fixed',
      },
    )

    expect(prismaMock.task.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stepsToReproduce: '<p>Open settings</p>',
          reproduceEvidenceUrl: 'https://example.com/reproduce',
          rootCause: '<p>Stale cache</p>',
          howItIsFixed: '<p>Invalidate cache</p>',
          fixedEvidenceUrl: 'https://example.com/fixed',
        }),
      }),
    )
  })

  it('clears the deliverable when the project changes without a replacement deliverable', async () => {
    prismaMock.task.findFirst.mockResolvedValue({
      id: 'task-1',
      status: 'TODO',
      assignedToId: 'builder-1',
      projectId: 'project-old',
      accountId: 'account-old',
      deliverableId: 'deliverable-old',
    })
    prismaMock.project.findFirst.mockResolvedValue({ accountId: 'account-new' })

    await updateTask({ userId: 'builder-1', role: 'BUILDER' }, 'task-1', {
      projectId: 'project-new',
    })

    expect(prismaMock.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          projectId: 'project-new',
          accountId: 'account-new',
          deliverableId: null,
        }),
      }),
    )
  })

  it('normalizes empty bug fields to null when updating a task', async () => {
    prismaMock.task.findFirst.mockResolvedValue({
      id: 'task-1',
      status: 'TODO',
      assignedToId: 'builder-1',
      projectId: null,
      accountId: null,
      deliverableId: null,
    })

    await updateTask({ userId: 'builder-1', role: 'BUILDER' }, 'task-1', {
      stepsToReproduce: '',
      reproduceEvidenceUrl: '',
      rootCause: '',
      howItIsFixed: '',
      fixedEvidenceUrl: '',
    })

    expect(prismaMock.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stepsToReproduce: null,
          reproduceEvidenceUrl: null,
          rootCause: null,
          howItIsFixed: null,
          fixedEvidenceUrl: null,
        }),
      }),
    )
  })

  it('records activity for every changed task-detail field', async () => {
    prismaMock.task.findFirst.mockResolvedValue({
      id: 'task-1',
      title: 'Original task',
      description: null,
      status: 'TODO',
      priority: 'MEDIUM',
      type: 'TASK',
      dueDate: null,
      startDate: null,
      timeEstimate: null,
      releaseNotes: null,
      demoRecordingUrl: null,
      stepsToReproduce: null,
      assignedToId: 'builder-1',
      projectId: null,
      accountId: null,
      deliverableId: null,
    })
    prismaMock.task.update.mockResolvedValue({ id: 'task-1', title: 'Renamed task' })

    await updateTask({ userId: 'builder-1', role: 'BUILDER' }, 'task-1', {
      title: 'Renamed task',
      description: '<p>Added context</p>',
      priority: 'HIGH',
      type: 'BUG',
      startDate: '2026-08-20',
      dueDate: '2026-08-25',
      timeEstimate: 4,
      releaseNotes: '<p>Ready to ship</p>',
      demoRecordingUrl: 'https://example.com/demo',
      stepsToReproduce: '<p>Open checkout</p>',
    })

    expect(
      prismaMock.activityLog.create.mock.calls.map(
        (call) => (call[0] as { data: { description: string } }).data.description,
      ),
    ).toEqual([
      'Renamed task to "Renamed task"',
      'Updated description',
      'Changed priority to High',
      'Changed task type to Bug',
      'Set start date to Aug 20, 2026',
      'Set due date to Aug 25, 2026',
      'Changed estimate to 4h',
      'Updated release notes',
      'Added demo recording',
      'Updated steps to reproduce',
    ])
  })

  it('records status-only updates in task activity', async () => {
    prismaMock.task.findFirst.mockResolvedValue({
      id: 'task-1',
      status: 'TODO',
      assignedToId: 'builder-1',
      projectId: null,
      accountId: null,
      deliverableId: null,
      isRecurring: false,
    })
    prismaMock.task.update.mockResolvedValue({ id: 'task-1', status: 'IN_PROGRESS' })

    await updateTaskStatus({ userId: 'builder-1', role: 'BUILDER' }, 'task-1', 'IN_PROGRESS')

    expect(prismaMock.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          description: 'Changed status to In progress',
          // `from`/`to` are what per-status time is reconstructed from.
          metadata: { field: 'status', from: 'TODO', to: 'IN_PROGRESS' },
        }),
      }),
    )
  })

  it('allows builders to update an accessible task assigned to another user', async () => {
    prismaMock.task.findFirst.mockResolvedValue({
      id: 'task-1',
      status: 'TODO',
      assignedToId: 'other-user',
      projectId: 'project-old',
      accountId: 'account-old',
      deliverableId: null,
    })
    prismaMock.project.findFirst.mockResolvedValue({ accountId: 'account-old' })
    prismaMock.task.update.mockResolvedValue({ id: 'task-1', title: 'Updated' })

    const result = await updateTask({ userId: 'builder-1', role: 'BUILDER' }, 'task-1', {
      title: 'Updated',
    })

    expect(result.reason).toBeNull()
    expect(prismaMock.task.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ title: 'Updated' }) }),
    )
  })

  it('rejects inaccessible standalone accounts on create', async () => {
    await expect(
      createTask(
        { userId: 'builder-1', role: 'BUILDER' },
        { title: 'Task', assignedToId: 'builder-1', accountId: 'account-1' },
      ),
    ).rejects.toBeInstanceOf(TaskScopeError)
  })
})
