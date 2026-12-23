import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  createTaskCollaborationDocument,
  taskCollaborationDocumentToHtml,
  type TaskCollaborationHtml,
} from '../task-collaboration-schema'

const prismaMock = vi.hoisted(() => {
  const mock = {
    task: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    taskCollaborationDocument: {
      upsert: vi.fn(),
    },
    activityLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  }
  mock.$transaction.mockImplementation((callback: (tx: unknown) => unknown) => callback(mock))
  return mock
})

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))

import {
  loadTaskCollaborationDocument,
  storeTaskCollaborationDocument,
} from '../task-collaboration-document.service'

const existingHtml: TaskCollaborationHtml = {
  description: '<p>Existing description</p>',
  releaseNotes: '<p>Existing release notes</p>',
  stepsToReproduce: '<p>Existing steps</p>',
  rootCause: '<p>Existing root cause</p>',
  howItIsFixed: '<p>Existing fix</p>',
}

function taskRow(
  html: TaskCollaborationHtml,
  state: Uint8Array | null = null,
): Record<string, unknown> {
  return {
    id: 'task-1',
    deletedAt: null,
    ...html,
    collaborationDocument: state ? { state: Buffer.from(state) } : null,
  }
}

describe('task collaboration document persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.$transaction.mockImplementation((callback: (tx: unknown) => unknown) =>
      callback(prismaMock),
    )
    prismaMock.task.update.mockResolvedValue({ id: 'task-1' })
    prismaMock.taskCollaborationDocument.upsert.mockResolvedValue({ taskId: 'task-1' })
    prismaMock.activityLog.create.mockResolvedValue({ id: 'activity-1' })
  })

  it('seeds a missing document from the task HTML', async () => {
    prismaMock.task.findFirst.mockResolvedValue(taskRow(existingHtml))

    const document = await loadTaskCollaborationDocument('task-1')

    expect(taskCollaborationDocumentToHtml(document)).toEqual(existingHtml)
  })

  it('loads canonical binary state instead of reseeding changed task mirrors', async () => {
    const canonical = createTaskCollaborationDocument({
      ...existingHtml,
      description: '<p>Canonical</p>',
    })
    prismaMock.task.findFirst.mockResolvedValue(
      taskRow(
        { ...existingHtml, description: '<p>Stale mirror</p>' },
        Y.encodeStateAsUpdate(canonical),
      ),
    )

    const document = await loadTaskCollaborationDocument('task-1')

    expect(taskCollaborationDocumentToHtml(document).description).toBe('<p>Canonical</p>')
  })

  it('stores binary state and all HTML mirrors in one transaction', async () => {
    const document = createTaskCollaborationDocument({
      ...existingHtml,
      description: '<p>Updated description</p>',
    })
    const updatedHtml = taskCollaborationDocumentToHtml(document)
    prismaMock.task.findFirst.mockResolvedValue(taskRow(existingHtml))

    const pendingHistory = {
      windowStartedAt: new Date('2026-08-23T10:00:00.000Z'),
      lastChangedAt: new Date('2026-08-23T10:00:05.000Z'),
      primaryEditorId: 'user-1',
      contributorIds: ['user-1', 'user-2'],
      trigger: 'AUTO' as const,
    }

    await storeTaskCollaborationDocument({
      taskId: 'task-1',
      document,
      actorId: 'user-1',
      pendingHistory,
    })

    expect(prismaMock.$transaction).toHaveBeenCalledOnce()
    expect(prismaMock.taskCollaborationDocument.upsert).toHaveBeenCalledWith({
      where: { taskId: 'task-1' },
      create: {
        taskId: 'task-1',
        state: Buffer.from(Y.encodeStateAsUpdate(document)),
        pendingHistoryStartedAt: pendingHistory.windowStartedAt,
        pendingHistoryLastChangedAt: pendingHistory.lastChangedAt,
        pendingHistoryPrimaryEditorId: 'user-1',
        pendingHistoryContributorIds: ['user-1', 'user-2'],
      },
      update: {
        state: Buffer.from(Y.encodeStateAsUpdate(document)),
        pendingHistoryStartedAt: pendingHistory.windowStartedAt,
        pendingHistoryLastChangedAt: pendingHistory.lastChangedAt,
        pendingHistoryPrimaryEditorId: 'user-1',
        pendingHistoryContributorIds: ['user-1', 'user-2'],
      },
    })
    expect(prismaMock.task.update).toHaveBeenCalledWith({
      where: { id: 'task-1' },
      data: updatedHtml,
    })
  })

  it('does not create activity for equivalent normalized HTML', async () => {
    const document = createTaskCollaborationDocument(existingHtml)
    prismaMock.task.findFirst.mockResolvedValue(
      taskRow({ ...existingHtml, description: '<p>Existing description</p>\n' }),
    )

    await storeTaskCollaborationDocument({ taskId: 'task-1', document, actorId: 'user-1' })

    expect(prismaMock.activityLog.create).not.toHaveBeenCalled()
  })

  it('creates one activity per changed field with the authenticated actor', async () => {
    const document = createTaskCollaborationDocument({
      ...existingHtml,
      description: '<p>Updated description</p>',
      rootCause: '',
    })
    prismaMock.task.findFirst.mockResolvedValue(taskRow(existingHtml))

    await storeTaskCollaborationDocument({ taskId: 'task-1', document, actorId: 'user-1' })

    expect(prismaMock.activityLog.create).toHaveBeenCalledTimes(2)
    expect(prismaMock.activityLog.create).toHaveBeenNthCalledWith(1, {
      data: {
        userId: 'user-1',
        action: 'UPDATED',
        entityType: 'TASK',
        entityId: 'task-1',
        description: 'Updated description',
        metadata: { field: 'description' },
      },
    })
    expect(prismaMock.activityLog.create).toHaveBeenNthCalledWith(2, {
      data: {
        userId: 'user-1',
        action: 'UPDATED',
        entityType: 'TASK',
        entityId: 'task-1',
        description: 'Cleared root cause',
        metadata: { field: 'rootCause' },
      },
    })
  })

  it('uses the system activity actor for server-originated updates', async () => {
    const document = createTaskCollaborationDocument({
      ...existingHtml,
      releaseNotes: '<p>Automated update</p>',
    })
    prismaMock.task.findFirst.mockResolvedValue(taskRow(existingHtml))

    await storeTaskCollaborationDocument({ taskId: 'task-1', document, actorId: null })

    expect(prismaMock.activityLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ userId: null }),
    })
  })

  it('rejects a missing task without creating a collaboration row', async () => {
    prismaMock.task.findFirst.mockResolvedValue(null)

    await expect(loadTaskCollaborationDocument('missing-task')).rejects.toThrow('Task not found')

    expect(prismaMock.taskCollaborationDocument.upsert).not.toHaveBeenCalled()
  })

  it('rejects a task deleted before store without creating a collaboration row', async () => {
    const document = createTaskCollaborationDocument(existingHtml)
    prismaMock.task.findFirst.mockResolvedValue(null)

    await expect(
      storeTaskCollaborationDocument({ taskId: 'task-1', document, actorId: 'user-1' }),
    ).rejects.toThrow('Task not found')

    expect(prismaMock.taskCollaborationDocument.upsert).not.toHaveBeenCalled()
  })
})
