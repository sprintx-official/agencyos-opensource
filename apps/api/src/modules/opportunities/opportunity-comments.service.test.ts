import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  opportunity: { findFirst: vi.fn(), findUnique: vi.fn() },
  opportunityComment: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  opportunityCommentReaction: { upsert: vi.fn(), deleteMany: vi.fn() },
  attachment: { count: vi.fn(), findMany: vi.fn() },
  user: { findFirst: vi.fn(), findMany: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../project-chat/project-chat.references', () => ({
  validateSenderCanReference: vi.fn().mockResolvedValue({ ok: true }),
  hydrateReferences: vi.fn().mockResolvedValue([]),
}))
vi.mock('./opportunity-comment-notifications', () => ({
  notifyOpportunityCommentMentions: vi.fn().mockResolvedValue(undefined),
}))

import {
  normalizeOpportunityCommentMetadata,
  userCanAccessOpportunity,
  validateOpportunityCommentContent,
} from './opportunity-comment-content'
import {
  addOpportunityCommentReaction,
  createOpportunityComment,
} from './opportunity-comments.service'

const opportunityId = '11111111-1111-4111-8111-111111111111'
const attachmentId = '22222222-2222-4222-8222-222222222222'

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.attachment.count.mockResolvedValue(1)
  prismaMock.attachment.findMany.mockResolvedValue([])
  prismaMock.user.findMany.mockResolvedValue([])
  prismaMock.opportunity.findFirst.mockResolvedValue({ id: opportunityId })
})

describe('opportunity comment content', () => {
  it('normalizes duplicate rich-content metadata without enabling broad mentions', () => {
    expect(
      normalizeOpportunityCommentMetadata({
        mentions: { userIds: ['user-1', 'user-1'], everyone: true },
        references: [{ type: 'doc', id: 'doc-1' }],
        attachmentIds: [attachmentId, attachmentId],
      }),
    ).toEqual({
      mentions: { userIds: ['user-1'], everyone: false, here: false },
      references: [{ type: 'doc', id: 'doc-1' }],
      attachmentIds: [attachmentId],
    })
  })

  it('accepts only attachments linked to the current opportunity', async () => {
    const metadata = normalizeOpportunityCommentMetadata({ attachmentIds: [attachmentId] })

    await expect(
      validateOpportunityCommentContent(opportunityId, 'user-1', 'BD', metadata),
    ).resolves.toEqual({ ok: true })
    expect(prismaMock.attachment.count).toHaveBeenCalledWith({
      where: { id: { in: [attachmentId] }, opportunityId, deletedAt: null },
    })
  })

  it('limits builder access to assigned opportunities', async () => {
    await userCanAccessOpportunity('builder-1', opportunityId, 'BUILDER')

    expect(prismaMock.opportunity.findFirst).toHaveBeenCalledWith({
      where: { id: opportunityId, assignedToId: 'builder-1', deletedAt: null },
      select: { id: true },
    })
  })
})

describe('opportunity comment persistence', () => {
  it('creates rich comments and scopes reactions to the opportunity', async () => {
    const createdAt = new Date('2026-08-19T10:00:00.000Z')
    const comment = {
      id: 'comment-1',
      opportunityId,
      authorId: 'user-1',
      content: 'Ready to send.',
      metadata: {},
      createdAt,
      updatedAt: createdAt,
      deletedAt: null,
      author: { id: 'user-1', firstName: 'Henry', lastName: 'Brooks', avatarUrl: null },
      reactions: [],
    }
    prismaMock.opportunityComment.create.mockResolvedValue(comment)
    prismaMock.opportunity.findUnique.mockResolvedValue({ title: 'New lead' })
    prismaMock.opportunityComment.findFirst.mockResolvedValue({ id: 'comment-1' })
    prismaMock.opportunityCommentReaction.upsert.mockResolvedValue({ id: 'reaction-1' })
    const metadata = normalizeOpportunityCommentMetadata({})

    await createOpportunityComment(opportunityId, 'user-1', 'BD', comment.content, metadata)
    await addOpportunityCommentReaction(opportunityId, 'comment-1', 'user-1', '👀')

    expect(prismaMock.opportunityComment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { opportunityId, authorId: 'user-1', content: 'Ready to send.', metadata },
      }),
    )
    expect(prismaMock.opportunityComment.findFirst).toHaveBeenCalledWith({
      where: { id: 'comment-1', opportunityId, deletedAt: null },
      select: { id: true },
    })
  })
})
