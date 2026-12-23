import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  attachment: { findFirst: vi.fn() },
  fileShare: { findUnique: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../shared/lib/conversation-access', () => ({ checkConversationAccess: vi.fn() }))
vi.mock('../docs/docs.access.service', () => ({ canAccessDoc: vi.fn() }))

import { canAccessFile } from './files.access.service'

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.fileShare.findUnique.mockResolvedValue(null)
})

describe('opportunity file access', () => {
  it('allows the assigned builder to open an opportunity attachment', async () => {
    prismaMock.attachment.findFirst.mockResolvedValue({
      uploadedById: 'someone-else',
      projectId: null,
      docId: null,
      project: null,
      message: null,
      opportunity: { assignedToId: 'builder-1', deletedAt: null },
    })

    await expect(canAccessFile('builder-1', 'file-1', 'BUILDER')).resolves.toEqual({
      allowed: true,
    })
  })
})
