import { Router, type Response } from 'express'
import { createCommentSchema, commentReactionSchema } from '@agencyos/validation'
import { validate } from '../../shared/middleware/validate'
import type { AuthRequest } from '../../shared/middleware/auth'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { logger } from '../../shared/lib/logger'
import * as commentsService from './task-comments.service'
import {
  listTaskCommentMentionables,
  normalizeTaskCommentMetadata,
  validateTaskCommentContent,
} from './task-comment-content'

export const taskCommentsRouter = Router({ mergeParams: true })

taskCommentsRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const comments = await commentsService.listTaskComments(
      req.params.id as string,
      req.user!.userId,
      req.user!.role,
    )
    res.json({ data: await withSignedAvatars(comments) })
  } catch (error) {
    logger.error(error, 'Failed to list task comments')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list comments' } })
  }
})

taskCommentsRouter.get('/mentionables', async (req: AuthRequest, res: Response) => {
  try {
    const users = await listTaskCommentMentionables(req.params.id as string)
    res.json({ data: await withSignedAvatars(users) })
  } catch (error) {
    logger.error(error, 'Failed to list task comment mentionables')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list people' } })
  }
})

taskCommentsRouter.post(
  '/',
  validate(createCommentSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const metadata = normalizeTaskCommentMetadata(req.body)
      const validation = await validateTaskCommentContent(
        req.params.id as string,
        req.user!.userId,
        req.user!.role,
        metadata,
      )
      if (!validation.ok) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: validation.message } })
        return
      }
      const comment = await commentsService.createTaskComment(
        req.params.id as string,
        req.user!.userId,
        req.user!.role,
        req.body.content,
        metadata,
      )
      res.status(201).json({ data: await withSignedAvatars(comment) })
    } catch (error) {
      logger.error(error, 'Failed to create task comment')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to create comment' } })
    }
  },
)

taskCommentsRouter.put(
  '/:commentId/reactions',
  validate(commentReactionSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const reaction = await commentsService.addTaskCommentReaction(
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
      logger.error(error, 'Failed to add task comment reaction')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to add reaction' } })
    }
  },
)

taskCommentsRouter.delete(
  '/:commentId/reactions/:emoji',
  validate(commentReactionSchema.loose(), 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const removed = await commentsService.removeTaskCommentReaction(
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
      logger.error(error, 'Failed to remove task comment reaction')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to remove reaction' } })
    }
  },
)
