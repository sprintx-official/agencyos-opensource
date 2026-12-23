import { NextFunction, Request, Response, Router } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { checkProjectAccess } from '../../shared/access/project-access'
import { logger } from '../../shared/lib/logger'
import { registerConversationMessageRoutes } from '../../shared/lib/conversation-message-routes'
import { findProjectChatConversationId, getProjectUploadScope } from './project-chat.service'
import { ensureProjectChatConversation } from './project-chat.ensure-service'
import { getMembersWithPresence } from './project-chat.members'

export const projectChatRouter = Router({ mergeParams: true })
projectChatRouter.use(authenticate)
projectChatRouter.use(clientGate({ allow: 'team-only' }))

const STATUS_CODE: Record<number, string> = {
  400: 'BAD_REQUEST',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
}

async function requireProjectAccess(req: Request, res: Response, next: NextFunction) {
  const { userId, role } = (req as AuthRequest).user!
  const projectId = req.params.id as string
  try {
    if (!(await checkProjectAccess(userId, role, projectId))) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied' } })
      return
    }
    res.locals.conversationId = await findProjectChatConversationId(projectId)
    next()
  } catch (err) {
    logger.error(err, 'Failed to check project chat access')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to check access' } })
  }
}

registerConversationMessageRoutes(projectChatRouter, {
  noun: 'chat',
  withReferences: true,
  requireAccess: () => requireProjectAccess,
  uploadExtras: (req) => getProjectUploadScope(req.params.id as string),
})

projectChatRouter.get('/members', requireProjectAccess, async (req, res) => {
  try {
    res.json({ data: await getMembersWithPresence(req.params.id as string) })
  } catch (err) {
    logger.error(err, 'Failed to fetch chat members')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to fetch members' } })
  }
})

projectChatRouter.post('/ensure', requireProjectAccess, async (req, res) => {
  try {
    const conv = await ensureProjectChatConversation(req.params.id as string)
    res.json({ data: conv })
  } catch (err) {
    const status = (err as Error & { status?: number }).status
    if (status) {
      const code = STATUS_CODE[status] ?? 'BAD_REQUEST'
      res.status(status).json({ error: { code, message: (err as Error).message } })
      return
    }
    logger.error(err, 'Failed to ensure project chat conversation')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to ensure conversation' } })
  }
})
