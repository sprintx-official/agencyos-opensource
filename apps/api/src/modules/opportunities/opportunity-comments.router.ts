import { Router, type Response } from 'express'
import { createCommentSchema, commentReactionSchema } from '@agencyos/validation'
import type { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { logger } from '../../shared/lib/logger'
import {
  listOpportunityCommentMentionables,
  normalizeOpportunityCommentMetadata,
  validateOpportunityCommentContent,
} from './opportunity-comment-content'
import * as commentsService from './opportunity-comments.service'

export const opportunityCommentsRouter = Router({ mergeParams: true })

opportunityCommentsRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const comments = await commentsService.listOpportunityComments(
      req.params.id as string,
      req.user!.userId,
      req.user!.role,
    )
    res.json({ data: await withSignedAvatars(comments) })
  } catch (error) {
    logger.error({ error }, 'Failed to list opportunity comments')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list comments' } })
  }
})

opportunityCommentsRouter.get('/mentionables', async (req: AuthRequest, res: Response) => {
  try {
    const users = await listOpportunityCommentMentionables(req.params.id as string)
    res.json({ data: await withSignedAvatars(users) })
  } catch (error) {
    logger.error({ error }, 'Failed to list opportunity comment mentionables')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list people' } })
  }
})

opportunityCommentsRouter.post(
  '/',
  validate(createCommentSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const metadata = normalizeOpportunityCommentMetadata(req.body)
      const validation = await validateOpportunityCommentContent(
        req.params.id as string,
        req.user!.userId,
        req.user!.role,
        metadata,
      )
      if (!validation.ok) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: validation.message } })
        return
      }
      const comment = await commentsService.createOpportunityComment(
        req.params.id as string,
        req.user!.userId,
        req.user!.role,
        req.body.content,
        metadata,
      )
      res.status(201).json({ data: await withSignedAvatars(comment) })
    } catch (error) {
      logger.error({ error }, 'Failed to create opportunity comment')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to create comment' } })
    }
  },
)

opportunityCommentsRouter.put(
  '/:commentId/reactions',
  validate(commentReactionSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const reaction = await commentsService.addOpportunityCommentReaction(
        req.params.id as string,
        req.params.commentId as string,
        req.user!.userId,
        req.body.emoji,
      )
      if (!reaction) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Comment not found' } })
        return
      }
      res.json({ data: await withSignedAvatars(reaction) })
    } catch (error) {
      logger.error({ error }, 'Failed to add opportunity comment reaction')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to add reaction' } })
    }
  },
)

opportunityCommentsRouter.delete(
  '/:commentId/reactions/:emoji',
  validate(commentReactionSchema.loose(), 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const removed = await commentsService.removeOpportunityCommentReaction(
        req.params.id as string,
        req.params.commentId as string,
        req.user!.userId,
        req.params.emoji as string,
      )
      if (!removed) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Comment not found' } })
        return
      }
      res.status(204).send()
    } catch (error) {
      logger.error({ error }, 'Failed to remove opportunity comment reaction')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to remove reaction' } })
    }
  },
)
