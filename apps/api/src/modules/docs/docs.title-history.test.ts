import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => {
  const mock = {
    doc: { update: vi.fn() },
    $transaction: vi.fn(),
  }
  mock.$transaction.mockImplementation((callback: (client: typeof mock) => unknown) =>
    callback(mock),
  )
  return mock
})
const runtimeMocks = vi.hoisted(() => ({ markVersionHistoryChanged: vi.fn() }))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../project-chat/context-nudge.service', () => ({ nudgeIfProject: vi.fn() }))
vi.mock('./document-collaboration-document.service', () => ({
  appendCollaborativeDocumentBodyFromRest: vi.fn().mockResolvedValue(false),
  replaceCollaborativeDocumentBodyFromRest: vi.fn().mockResolvedValue(false),
}))
vi.mock('../version-history/version-history-runtime', () => runtimeMocks)

import { updateDoc } from './docs.service'

describe('document title history', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.$transaction.mockImplementation((callback: (client: typeof prismaMock) => unknown) =>
      callback(prismaMock),
    )
    prismaMock.doc.update.mockResolvedValue({
      id: 'doc-1',
      title: 'Renamed',
      parentId: null,
      tags: [],
    })
    runtimeMocks.markVersionHistoryChanged.mockResolvedValue(undefined)
  })

  it('marks a title-only update with the editor', async () => {
    await updateDoc('user-1', 'doc-1', { title: 'Renamed' })

    expect(runtimeMocks.markVersionHistoryChanged).toHaveBeenCalledWith({
      subject: { kind: 'DOCUMENT', id: 'doc-1' },
      actorId: 'user-1',
      trigger: 'AUTO',
    })
  })
})
