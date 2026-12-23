import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  doc: { findMany: vi.fn() },
  attachment: { findMany: vi.fn(), findUnique: vi.fn() },
  projectMember: { findFirst: vi.fn() },
  fileShare: { findFirst: vi.fn() },
  blocker: { findMany: vi.fn() },
  task: { findMany: vi.fn() },
}))
const canAccessDoc = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: vi.fn((value: unknown) => value) }))
vi.mock('../docs/docs.access.service', () => ({ canAccessDoc }))
vi.mock('../blockers/blockers.access', () => ({ blockerAccessFilter: () => ({}) }))
vi.mock('../tasks/tasks.service', () => ({ accessibleTaskWhere: () => ({}) }))

import { hydrateReferences } from './project-chat.references'

describe('hydrateReferences', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prisma.doc.findMany.mockResolvedValue([
      { id: 'd1', title: 'Brief', updatedAt: new Date('2026-11-20T00:00:00Z'), lastEditedBy: null },
    ])
    prisma.attachment.findMany.mockResolvedValue([
      {
        id: 'f1',
        fileName: 'spec.pdf',
        fileSize: 10,
        mimeType: 'application/pdf',
        storageUrl: 'k',
      },
    ])
    prisma.attachment.findUnique.mockResolvedValue({ uploadedById: 'u1', projectId: null })
    prisma.blocker.findMany.mockResolvedValue([])
    prisma.task.findMany.mockResolvedValue([])
    canAccessDoc.mockResolvedValue({ allowed: true })
  })

  it('checks access once per distinct doc and file however often they are referenced', async () => {
    const refs = [
      { type: 'doc' as const, id: 'd1' },
      { type: 'file' as const, id: 'f1' },
      { type: 'doc' as const, id: 'd1' },
      { type: 'file' as const, id: 'f1' },
      { type: 'doc' as const, id: 'd1' },
    ]
    const result = await hydrateReferences('u1', 'BUILDER', refs)

    expect(canAccessDoc).toHaveBeenCalledTimes(1)
    expect(prisma.attachment.findUnique).toHaveBeenCalledTimes(1)
    expect(result).toHaveLength(5)
    expect(result.map((r) => [r.type, r.allowed])).toEqual([
      ['doc', true],
      ['file', true],
      ['doc', true],
      ['file', true],
      ['doc', true],
    ])
  })
})
