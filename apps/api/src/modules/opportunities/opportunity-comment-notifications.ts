import { getIO } from '../../shared/socket'
import { logger } from '../../shared/lib/logger'
import { dispatch } from '../notifications/notification-dispatcher'

export async function notifyOpportunityCommentMentions(input: {
  actorId: string
  actorName: string
  recipientIds: string[]
  opportunityId: string
  commentId: string
  opportunityTitle: string
}) {
  const recipientIds = [...new Set(input.recipientIds)].filter((id) => id !== input.actorId)
  if (!recipientIds.length) return
  try {
    await dispatch(getIO(), {
      recipientIds,
      type: 'OPPORTUNITY_COMMENT_MENTION',
      persist: true,
      dedup: { entityType: 'OPPORTUNITY', entityId: `${input.opportunityId}:${input.commentId}` },
      payload: {
        title: `${input.actorName} mentioned you in an opportunity`,
        body: input.opportunityTitle,
        tag: `opportunity-comment-mention:${input.commentId}`,
        projectId: null,
        opportunityId: input.opportunityId,
      },
    })
  } catch (error) {
    logger.error(
      { error, opportunityId: input.opportunityId },
      'Opportunity comment mention notification failed',
    )
  }
}
