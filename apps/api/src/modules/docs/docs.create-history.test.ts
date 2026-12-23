import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  doc: { create: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../project-chat/context-nudge.service', () => ({ nudgeIfProject: vi.fn() }))
vi.mock('./document-collaboration-document.service', () => ({
  appendCollaborativeDocumentBodyFromRest: vi.fn().mockResolvedValue(false),
  replaceCollaborativeDocumentBodyFromRest: vi.fn().mockResolvedValue(false),
}))

import { createDoc } from './docs.service'

describe('document creation history', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.doc.create.mockResolvedValue({
      id: 'doc-1',
      title: 'Document',
      content: '<p>Initial body</p>',
      projectId: null,
      parentId: null,
      tags: [],
    })
  })

  it('creates the initial title and body revision atomically', async () => {
    await createDoc('user-1', { title: 'Document', content: '<p>Initial body</p>' })

    expect(prismaMock.doc.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          richTextRevisions: {
            create: expect.objectContaining({
              title: 'Document',
              content: '<p>Initial body</p>',
              contentHash: expect.stringMatching(/^[a-f0-9]{64}$/),
              trigger: 'BASELINE',
              primaryEditorId: 'user-1',
              contributors: { create: [{ userId: 'user-1' }] },
            }),
          },
        }),
      }),
    )
  })
})
