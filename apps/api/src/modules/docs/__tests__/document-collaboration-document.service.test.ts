import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  createDocumentCollaborationDocument,
  documentCollaborationDocumentToHtml,
} from '../document-collaboration-schema'

const prismaMock = vi.hoisted(() => {
  const mock = {
    doc: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    docCollaborationDocument: {
      upsert: vi.fn(),
    },
    $transaction: vi.fn(),
  }
  mock.$transaction.mockImplementation((callback: (tx: unknown) => unknown) => callback(mock))
  return mock
})

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))

import {
  appendCollaborativeDocumentBodyFromRest,
  loadDocumentCollaborationDocument,
  replaceCollaborativeDocumentBodyFromRest,
  setDocumentCollaborationRuntime,
  storeDocumentCollaborationDocument,
} from '../document-collaboration-document.service'

function docRow(content: string, state: Uint8Array | null = null) {
  return {
    id: 'doc-1',
    content,
    lastEditedById: 'user-0',
    collaborationDocument: state ? { state: Buffer.from(state) } : null,
  }
}

describe('document collaboration persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setDocumentCollaborationRuntime(null)
    prismaMock.$transaction.mockImplementation((callback: (tx: unknown) => unknown) =>
      callback(prismaMock),
    )
    prismaMock.doc.update.mockResolvedValue({ id: 'doc-1' })
    prismaMock.docCollaborationDocument.upsert.mockResolvedValue({ docId: 'doc-1' })
  })

  it('seeds missing collaboration state from the mirrored document body', async () => {
    prismaMock.doc.findFirst.mockResolvedValue(docRow('<p>Legacy body</p>'))

    const document = await loadDocumentCollaborationDocument('doc-1')

    expect(documentCollaborationDocumentToHtml(document)).toBe('<p>Legacy body</p>')
  })

  it('loads canonical binary state instead of a stale body mirror', async () => {
    const canonical = createDocumentCollaborationDocument('<p>Canonical body</p>')
    prismaMock.doc.findFirst.mockResolvedValue(
      docRow('<p>Stale body</p>', Y.encodeStateAsUpdate(canonical)),
    )

    const document = await loadDocumentCollaborationDocument('doc-1')

    expect(documentCollaborationDocumentToHtml(document)).toBe('<p>Canonical body</p>')
  })

  it('stores binary state and mirrors a changed body with search text and editor', async () => {
    const document = createDocumentCollaborationDocument('<p>Updated body</p>')
    prismaMock.doc.findFirst.mockResolvedValue(docRow('<p>Previous body</p>'))

    const pendingHistory = {
      windowStartedAt: new Date('2026-08-23T10:00:00.000Z'),
      lastChangedAt: new Date('2026-08-23T10:00:05.000Z'),
      primaryEditorId: 'user-1',
      contributorIds: ['user-1', 'user-2'],
      trigger: 'AUTO' as const,
    }

    await storeDocumentCollaborationDocument({
      docId: 'doc-1',
      document,
      actorId: 'user-1',
      pendingHistory,
    })

    expect(prismaMock.docCollaborationDocument.upsert).toHaveBeenCalledWith({
      where: { docId: 'doc-1' },
      create: {
        docId: 'doc-1',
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
    expect(prismaMock.doc.update).toHaveBeenCalledWith({
      where: { id: 'doc-1' },
      data: {
        content: '<p>Updated body</p>',
        searchText: 'Updated body',
        lastEditedById: 'user-1',
      },
    })
  })

  it('does not change document metadata when normalized body content is unchanged', async () => {
    const document = createDocumentCollaborationDocument('<p>Same body</p>')
    prismaMock.doc.findFirst.mockResolvedValue(docRow('<p>Same body</p>\n'))

    await storeDocumentCollaborationDocument({ docId: 'doc-1', document, actorId: 'user-2' })

    expect(prismaMock.docCollaborationDocument.upsert).toHaveBeenCalledOnce()
    expect(prismaMock.doc.update).not.toHaveBeenCalled()
  })

  it('fails closed for a missing or deleted document', async () => {
    prismaMock.doc.findFirst.mockResolvedValue(null)

    await expect(loadDocumentCollaborationDocument('missing-doc')).rejects.toThrow(
      'Document not found',
    )
    await expect(
      storeDocumentCollaborationDocument({
        docId: 'missing-doc',
        document: createDocumentCollaborationDocument(''),
        actorId: 'user-1',
      }),
    ).rejects.toThrow('Document not found')
    expect(prismaMock.docCollaborationDocument.upsert).not.toHaveBeenCalled()
  })

  it('routes REST replace and append operations through the active runtime', async () => {
    const runtime = {
      replaceBody: vi.fn().mockResolvedValue(undefined),
      appendBody: vi.fn().mockResolvedValue(undefined),
    }
    setDocumentCollaborationRuntime(runtime)

    await expect(
      replaceCollaborativeDocumentBodyFromRest({
        docId: 'doc-1',
        actorId: 'user-1',
        html: '<p>Replacement</p>',
      }),
    ).resolves.toBe(true)
    await expect(
      appendCollaborativeDocumentBodyFromRest({
        docId: 'doc-1',
        actorId: 'user-1',
        htmlSuffix: '<p>Suffix</p>',
      }),
    ).resolves.toBe(true)

    expect(runtime.replaceBody).toHaveBeenCalledWith({
      docId: 'doc-1',
      actorId: 'user-1',
      html: '<p>Replacement</p>',
    })
    expect(runtime.appendBody).toHaveBeenCalledWith({
      docId: 'doc-1',
      actorId: 'user-1',
      htmlSuffix: '<p>Suffix</p>',
    })
  })

  it('reports REST body operations as unhandled without a runtime', async () => {
    await expect(
      replaceCollaborativeDocumentBodyFromRest({
        docId: 'doc-1',
        actorId: 'user-1',
        html: '<p>Replacement</p>',
      }),
    ).resolves.toBe(false)
    await expect(
      appendCollaborativeDocumentBodyFromRest({
        docId: 'doc-1',
        actorId: 'user-1',
        htmlSuffix: '<p>Suffix</p>',
      }),
    ).resolves.toBe(false)
  })
})
