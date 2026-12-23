import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createDocumentCollaborationDocument,
  replaceDocumentCollaborationBody,
} from '../docs/document-collaboration-schema'
import {
  createTaskCollaborationDocument,
  replaceTaskCollaborationField,
} from '../tasks/task-collaboration-schema'

const coordinatorMock = vi.hoisted(() => ({
  markChanged: vi.fn(),
  hydrate: vi.fn(),
  pending: vi.fn(),
  destroy: vi.fn(),
}))

const prismaMock = vi.hoisted(() => ({
  doc: { findFirst: vi.fn() },
  docCollaborationDocument: { updateMany: vi.fn() },
  taskCollaborationDocument: { updateMany: vi.fn() },
}))

vi.mock('./version-history-coordinator', () => ({
  VersionHistoryCoordinator: class {
    markChanged = coordinatorMock.markChanged
    hydrate = coordinatorMock.hydrate
    pending = coordinatorMock.pending
    destroy = coordinatorMock.destroy
  },
}))
vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))

import {
  hydrateHistoryForDocumentName,
  observeCollaborationChange,
} from './version-history-collaboration'

const taskHtml = {
  description: '<p>Description</p>',
  releaseNotes: '<p>Release notes</p>',
  stepsToReproduce: '<p>Steps</p>',
  rootCause: '<p>Cause</p>',
  howItIsFixed: '<p>Fix</p>',
}

describe('version history collaboration integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.doc.findFirst.mockResolvedValue({ title: 'Document title' })
  })

  it('marks document body changes with the authenticated actor', async () => {
    const document = createDocumentCollaborationDocument('<p>Original</p>')
    replaceDocumentCollaborationBody(document, '<p>Changed</p>')

    await observeCollaborationChange({
      documentName: 'doc:doc-1',
      document,
      actorId: 'user-1',
    })

    expect(coordinatorMock.markChanged).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: { kind: 'DOCUMENT', id: 'doc-1' },
        actorId: 'user-1',
      }),
    )
    const change = coordinatorMock.markChanged.mock.calls[0][0]
    await expect(change.snapshot()).resolves.toEqual({
      title: 'Document title',
      content: '<p>Changed</p>',
    })
  })

  it('ignores task changes outside the description fragment', async () => {
    const document = createTaskCollaborationDocument(taskHtml)
    hydrateHistoryForDocumentName('task:task-1', document, null)
    replaceTaskCollaborationField(document, 'releaseNotes', '<p>Changed release notes</p>')

    await observeCollaborationChange({
      documentName: 'task:task-1',
      document,
      actorId: 'user-1',
    })

    expect(coordinatorMock.markChanged).not.toHaveBeenCalled()
  })

  it('marks task description changes only', async () => {
    const document = createTaskCollaborationDocument(taskHtml)
    hydrateHistoryForDocumentName('task:task-1', document, null)
    replaceTaskCollaborationField(document, 'description', '<p>Changed description</p>')

    await observeCollaborationChange({
      documentName: 'task:task-1',
      document,
      actorId: 'user-2',
    })

    expect(coordinatorMock.markChanged).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: { kind: 'TASK_DESCRIPTION', id: 'task-1' },
        actorId: 'user-2',
      }),
    )
  })
})
