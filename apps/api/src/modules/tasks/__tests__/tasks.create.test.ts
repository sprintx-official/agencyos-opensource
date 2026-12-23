import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  task: { create: vi.fn() },
  project: { findFirst: vi.fn() },
  deliverable: { findFirst: vi.fn() },
  account: { findFirst: vi.fn() },
  activityLog: { create: vi.fn() },
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../../shared/access/project-access', () => ({ checkProjectAccess: vi.fn() }))
vi.mock('../tasks.notifications', () => ({ notifyAssignee: vi.fn() }))

import { createTask } from '../tasks.service'

const body = {
  title: 'New task',
  assignedToId: 'builder-1',
  deliverableId: 'deliverable-1',
}

describe('task creation deliverable validation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.task.create.mockResolvedValue({
      id: 'task-1',
      title: 'New task',
      assignedToId: null,
      projectId: 'project-1',
    })
    prismaMock.activityLog.create.mockResolvedValue({})
  })

  it.each(['COMPLETED', 'CANCELLED'])(
    'rejects a %s deliverable before insertion',
    async (status) => {
      prismaMock.deliverable.findFirst.mockResolvedValue({
        projectId: 'project-1',
        status,
        project: { accountId: 'account-1' },
      })

      await expect(createTask({ userId: 'owner-1', role: 'OWNER' }, body)).rejects.toMatchObject({
        code: 'DELIVERABLE_CLOSED',
        message: 'Tasks cannot be created in completed or cancelled deliverables',
      })
      expect(prismaMock.task.create).not.toHaveBeenCalled()
    },
  )

  it('creates a task in an open deliverable', async () => {
    prismaMock.deliverable.findFirst.mockResolvedValue({
      projectId: 'project-1',
      status: 'IN_PROGRESS',
      project: { accountId: 'account-1' },
    })

    await createTask({ userId: 'owner-1', role: 'OWNER' }, body)

    expect(prismaMock.task.create).toHaveBeenCalledOnce()
  })

  it('creates the initial description revision atomically', async () => {
    prismaMock.deliverable.findFirst.mockResolvedValue({
      projectId: 'project-1',
      status: 'IN_PROGRESS',
      project: { accountId: 'account-1' },
    })

    await createTask(
      { userId: 'owner-1', role: 'OWNER' },
      { ...body, description: '<p>Initial description</p>' },
    )

    expect(prismaMock.task.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          richTextRevisions: {
            create: expect.objectContaining({
              title: null,
              content: '<p>Initial description</p>',
              contentHash: expect.stringMatching(/^[a-f0-9]{64}$/),
              trigger: 'BASELINE',
              primaryEditorId: 'owner-1',
              contributors: { create: [{ userId: 'owner-1' }] },
            }),
          },
        }),
      }),
    )
  })
})
