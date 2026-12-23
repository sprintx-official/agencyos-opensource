import { Router, Response } from 'express'
import type { z } from 'zod'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { logger } from '../../shared/lib/logger'
import { validate } from '../../shared/middleware/validate'
import { canAccessDoc } from '../docs/docs.access.service'
import {
  createOrReuseRequest,
  prepareAccessRequestNotification,
  fanoutAccessRequestNotifications,
  grantRequest,
  denyRequestForGrantor,
  isUserGrantorForDoc,
  loadAccessRequestForUser,
  DocAccessRequestError,
} from './doc-access-requests.service'
import {
  createRequestBodySchema,
  docIdParamSchema,
  requestIdParamSchema,
  docAndRequestParamsSchema,
} from './doc-access-requests.schema'
import { getIO } from '../../shared/socket'

export const docAccessRequestsRouter = Router({ mergeParams: true })
docAccessRequestsRouter.use(authenticate)
docAccessRequestsRouter.use(clientGate({ allow: 'team-only' }))

docAccessRequestsRouter.post(
  '/docs/:docId/access-requests',
  validate(docIdParamSchema, 'params'),
  validate(createRequestBodySchema, 'body'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { docId } = req.params as z.infer<typeof docIdParamSchema>
      const { messageId } = req.body as z.infer<typeof createRequestBodySchema>

      const access = await canAccessDoc(req.user!.userId, docId, req.user!.role)
      if (access.allowed) {
        res
          .status(409)
          .json({ error: { code: 'ALREADY_ACCESSIBLE', message: 'You already have access' } })
        return
      }

      const request = await createOrReuseRequest({
        docId,
        requesterId: req.user!.userId,
        messageId,
      })

      const meta = await prepareAccessRequestNotification({
        docId,
        requesterId: req.user!.userId,
        messageId,
      })

      await fanoutAccessRequestNotifications(getIO(), {
        requestId: request.id,
        docId,
        requesterId: req.user!.userId,
        ...meta,
      })

      res.status(201).json({ data: request })
    } catch (err) {
      logger.error(err, 'Failed to create access request')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed' } })
    }
  },
)

docAccessRequestsRouter.post(
  '/docs/:docId/access-requests/:requestId/grant',
  validate(docAndRequestParamsSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { docId, requestId } = req.params as z.infer<typeof docAndRequestParamsSchema>

      const isGrantor = await isUserGrantorForDoc(req.user!.userId, req.user!.role, docId)
      if (!isGrantor) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot grant' } })
        return
      }

      const result = await grantRequest({ requestId, docId, grantorId: req.user!.userId })
      if (!result) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Request not found' } })
        return
      }

      const io = getIO()
      io.to(`user:${result.requesterId}`).emit('doc:access-granted', {
        docId: result.docId,
        userId: result.requesterId,
      })

      res.json({ data: { ok: true } })
    } catch (err) {
      if (err instanceof DocAccessRequestError) {
        res.status(409).json({ error: { code: err.code, message: err.message } })
        return
      }
      logger.error(err, 'Failed to grant access')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed' } })
    }
  },
)

docAccessRequestsRouter.post(
  '/docs/:docId/access-requests/:requestId/deny',
  validate(docAndRequestParamsSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { docId, requestId } = req.params as z.infer<typeof docAndRequestParamsSchema>

      // Without this gate any user could trigger the service's auto-DENIED transition.
      const isGrantor = await isUserGrantorForDoc(req.user!.userId, req.user!.role, docId)
      if (!isGrantor) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot deny' } })
        return
      }

      await denyRequestForGrantor({ requestId, docId, grantorId: req.user!.userId })
      res.json({ data: { ok: true } })
    } catch (err) {
      logger.error(err, 'Failed to deny access request')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed' } })
    }
  },
)

docAccessRequestsRouter.get(
  '/access-requests/:requestId',
  validate(requestIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { requestId } = req.params as z.infer<typeof requestIdParamSchema>
      const result = await loadAccessRequestForUser({
        requestId,
        userId: req.user!.userId,
        userRole: req.user!.role,
      })
      // 404 for both missing and unauthorized so request ids can't be probed.
      if (!result.ok) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } })
        return
      }
      res.json({ data: result.data })
    } catch (err) {
      logger.error(err, 'Failed to load access request')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed' } })
    }
  },
)
