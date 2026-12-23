import { beforeEach, describe, expect, it, vi } from 'vitest'

const collaborationMocks = vi.hoisted(() => ({
  replaceBody: vi.fn(),
  appendBody: vi.fn(),
}))

const prismaMock = vi.hoisted(() => {
  const mock = {
    doc: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  }
  mock.$transaction.mockImplementation((callback: (tx: unknown) => unknown) => callback(mock))
  return mock
})

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../document-collaboration-document.service', () => ({
  replaceCollaborativeDocumentBodyFromRest: collaborationMocks.replaceBody,
  appendCollaborativeDocumentBodyFromRest: collaborationMocks.appendBody,
}))
vi.mock('../../project-chat/context-nudge.service', () => ({ nudgeIfProject: vi.fn() }))

import { appendDocContent, updateDoc } from '../docs.service'

const docRow = {
  id: 'doc-1',
  title: 'Document',
  content: '<p>Current</p>',
  searchText: 'Current',
  createdById: 'user-1',
  lastEditedById: 'user-1',
  parentId: null,
  projectId: null,
  accountId: null,
  deliverableId: null,
  isPinned: false,
  inheritsSharing: true,
  tags: [],
  shares: [],
  views: [],
  createdBy: null,
  lastEditedBy: null,
  project: null,
  account: null,
  deliverable: null,
}

describe('document REST updates with collaboration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.$transaction.mockImplementation((callback: (tx: unknown) => unknown) =>
      callback(prismaMock),
    )
    prismaMock.doc.findFirst.mockResolvedValue(docRow)
    prismaMock.doc.findUnique.mockResolvedValue({ id: 'doc-1', updatedAt: new Date(0) })
    prismaMock.doc.update.mockResolvedValue(docRow)
    collaborationMocks.replaceBody.mockResolvedValue(true)
    collaborationMocks.appendBody.mockResolvedValue(true)
  })

  it('routes a body-only update through Yjs without a direct document update', async () => {
    await updateDoc('user-2', 'doc-1', { content: '<p>Replacement</p>' })

    expect(collaborationMocks.replaceBody).toHaveBeenCalledWith({
      docId: 'doc-1',
      actorId: 'user-2',
      html: '<p>Replacement</p>',
    })
    expect(prismaMock.doc.update).not.toHaveBeenCalled()
  })

  it('keeps simultaneous metadata writes out of the collaborative body update', async () => {
    await updateDoc('user-2', 'doc-1', {
      title: 'Renamed',
      content: '<p>Replacement</p>',
    })

    expect(prismaMock.doc.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'doc-1' },
        data: { lastEditedById: 'user-2', title: 'Renamed' },
      }),
    )
  })

  it('uses legacy direct persistence when the collaboration runtime is disabled', async () => {
    collaborationMocks.replaceBody.mockResolvedValue(false)

    await updateDoc('user-2', 'doc-1', { content: '<p>Legacy update</p>' })

    expect(prismaMock.doc.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          lastEditedById: 'user-2',
          content: '<p>Legacy update</p>',
          searchText: 'Legacy update',
        },
      }),
    )
  })

  it('appends inside the current Yjs body when collaboration is active', async () => {
    await appendDocContent('user-2', 'doc-1', '<p>Suffix</p>')

    expect(collaborationMocks.appendBody).toHaveBeenCalledWith({
      docId: 'doc-1',
      actorId: 'user-2',
      htmlSuffix: '<p>Suffix</p>',
    })
    expect(prismaMock.$transaction).not.toHaveBeenCalled()
    expect(prismaMock.doc.update).not.toHaveBeenCalled()
  })
})
