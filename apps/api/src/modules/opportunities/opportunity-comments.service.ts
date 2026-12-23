import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import {
  hydrateOpportunityComments,
  type OpportunityCommentMetadata,
} from './opportunity-comment-content'
import { notifyOpportunityCommentMentions } from './opportunity-comment-notifications'

const OPPORTUNITY_COMMENT_INCLUDE = {
  author: { select: USER_PUBLIC_SELECT },
  reactions: {
    include: { user: { select: USER_PUBLIC_SELECT } },
    orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
  },
}

export async function listOpportunityComments(
  opportunityId: string,
  viewerId: string,
  viewerRole: string,
) {
  const comments = await prisma.opportunityComment.findMany({
    where: { opportunityId, deletedAt: null },
    include: OPPORTUNITY_COMMENT_INCLUDE,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  })
  return hydrateOpportunityComments(viewerId, viewerRole, comments)
}

export async function createOpportunityComment(
  opportunityId: string,
  authorId: string,
  viewerRole: string,
  content: string,
  metadata: OpportunityCommentMetadata,
) {
  const comment = await prisma.opportunityComment.create({
    data: { opportunityId, authorId, content, metadata },
    include: OPPORTUNITY_COMMENT_INCLUDE,
  })
  const opportunity = await prisma.opportunity.findUnique({
    where: { id: opportunityId },
    select: { title: true },
  })
  if (opportunity) {
    await notifyOpportunityCommentMentions({
      actorId: authorId,
      actorName: `${comment.author.firstName} ${comment.author.lastName}`,
      recipientIds: metadata.mentions.userIds,
      opportunityId,
      commentId: comment.id,
      opportunityTitle: opportunity.title,
    })
  }
  return (await hydrateOpportunityComments(authorId, viewerRole, [comment]))[0]
}

async function findScopedComment(opportunityId: string, commentId: string) {
  return prisma.opportunityComment.findFirst({
    where: { id: commentId, opportunityId, deletedAt: null },
    select: { id: true },
  })
}

export async function addOpportunityCommentReaction(
  opportunityId: string,
  commentId: string,
  userId: string,
  emoji: string,
) {
  if (!(await findScopedComment(opportunityId, commentId))) return null
  return prisma.opportunityCommentReaction.upsert({
    where: { commentId_userId_emoji: { commentId, userId, emoji } },
    create: { commentId, userId, emoji },
    update: {},
    include: { user: { select: USER_PUBLIC_SELECT } },
  })
}

export async function removeOpportunityCommentReaction(
  opportunityId: string,
  commentId: string,
  userId: string,
  emoji: string,
) {
  if (!(await findScopedComment(opportunityId, commentId))) return false
  await prisma.opportunityCommentReaction.deleteMany({ where: { commentId, userId, emoji } })
  return true
}
