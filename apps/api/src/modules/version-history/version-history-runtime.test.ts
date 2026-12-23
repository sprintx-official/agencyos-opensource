import type { Server } from '@hocuspocus/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createDocumentCollaborationDocument,
  documentCollaborationDocumentToHtml,
} from '../docs/document-collaboration-schema'
import {
  createTaskCollaborationDocument,
  taskCollaborationFieldToHtml,
} from '../tasks/task-collaboration-schema'

const prismaMock = vi.hoisted(() => ({
  doc: { findFirst: vi.fn(), update: vi.fn() },
  task: { findFirst: vi.fn() },
}))
const coordinatorMock = vi.hoisted(() => ({
  flush: vi.fn(),
  markChanged: vi.fn(),
  pending: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('./version-history-collaboration', () => ({
  versionHistoryCoordinator: coordinatorMock,
}))

import { createCollaborationVersionHistoryRuntime } from './version-history-runtime'

function collaborationFor(document: import('yjs').Doc) {
  const connection = {
    transact: vi.fn(async (operation: (value: import('yjs').Doc) => void) => operation(document)),
    disconnect: vi.fn().mockResolvedValue(undefined),
  }
  const openDirectConnection = vi.fn().mockResolvedValue(connection)
  const collaboration = {
    hocuspocus: { openDirectConnection },
  } as unknown as Server
  return { collaboration, connection, openDirectConnection }
}

describe('collaboration version history runtime', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    coordinatorMock.pending.mockReturnValue(null)
    coordinatorMock.flush.mockResolvedValue(undefined)
    prismaMock.doc.update.mockResolvedValue({ id: 'doc-1' })
  })

  it('captures the live document body with its database title and editor', async () => {
    const document = createDocumentCollaborationDocument('<p>Live body</p>')
    const { collaboration, connection, openDirectConnection } = collaborationFor(document)
    prismaMock.doc.findFirst.mockResolvedValue({ title: 'Live title', lastEditedById: 'user-1' })

    const runtime = createCollaborationVersionHistoryRuntime(collaboration)

    await expect(runtime.capture({ kind: 'DOCUMENT', id: 'doc-1' })).resolves.toEqual({
      snapshot: { title: 'Live title', content: '<p>Live body</p>' },
      primaryEditorId: 'user-1',
    })
    expect(openDirectConnection).toHaveBeenCalledWith('doc:doc-1', {
      docId: 'doc-1',
      role: 'SERVER',
      permission: 'EDIT',
    })
    expect(connection.disconnect).toHaveBeenCalledOnce()
  })

  it('captures a task description without attributing the read to a fake user', async () => {
    const document = createTaskCollaborationDocument({
      description: '<p>Live description</p>',
      releaseNotes: '',
      stepsToReproduce: '',
      rootCause: '',
      howItIsFixed: '',
    })
    const { collaboration, openDirectConnection } = collaborationFor(document)
    prismaMock.task.findFirst.mockResolvedValue({ assignedById: 'user-1' })

    const runtime = createCollaborationVersionHistoryRuntime(collaboration)

    await expect(runtime.capture({ kind: 'TASK_DESCRIPTION', id: 'task-1' })).resolves.toEqual({
      snapshot: { title: null, content: '<p>Live description</p>' },
      primaryEditorId: 'user-1',
    })
    expect(openDirectConnection).toHaveBeenCalledWith('task:task-1', {
      taskId: 'task-1',
      role: 'SERVER',
    })
  })

  it('replaces only the live task description fragment', async () => {
    const document = createTaskCollaborationDocument({
      description: '<p>Before</p>',
      releaseNotes: '<p>Keep</p>',
      stepsToReproduce: '',
      rootCause: '',
      howItIsFixed: '',
    })
    const { collaboration } = collaborationFor(document)
    const runtime = createCollaborationVersionHistoryRuntime(collaboration)

    await runtime.replace({
      subject: { kind: 'TASK_DESCRIPTION', id: 'task-1' },
      actorId: 'user-1',
      snapshot: { title: null, content: '<p>Restored</p>' },
    })

    expect(taskCollaborationFieldToHtml(document, 'description')).toBe('<p>Restored</p>')
    expect(taskCollaborationFieldToHtml(document, 'releaseNotes')).toBe('<p>Keep</p>')
  })

  it('restores document title and body together', async () => {
    const document = createDocumentCollaborationDocument('<p>Before</p>')
    const { collaboration } = collaborationFor(document)
    const runtime = createCollaborationVersionHistoryRuntime(collaboration)

    await runtime.replace({
      subject: { kind: 'DOCUMENT', id: 'doc-1' },
      actorId: 'user-2',
      snapshot: { title: 'Restored title', content: '<p>Restored body</p>' },
    })

    expect(prismaMock.doc.update).toHaveBeenCalledWith({
      where: { id: 'doc-1' },
      data: { title: 'Restored title', lastEditedById: 'user-2' },
    })
    expect(documentCollaborationDocumentToHtml(document)).toBe('<p>Restored body</p>')
  })
})
