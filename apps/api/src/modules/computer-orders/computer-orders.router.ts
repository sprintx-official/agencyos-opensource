import { Router, type Response } from 'express'
import { validate } from '../../shared/middleware/validate'
import { validatedQuery } from '../_shared/validated-query'
import { logger } from '../../shared/lib/logger'
import { requireComputerToken, type ComputerRequest } from './computer-orders.auth'
import {
  finishOrderSchema,
  nextOrderQuerySchema,
  orderParamsSchema,
} from './computer-orders.schema'
import { finishOrder, releaseOrder, toOrderView, waitForNextOrder } from './computer-orders.service'

export const computerOrdersRouter = Router()

computerOrdersRouter.use(requireComputerToken)

computerOrdersRouter.get(
  '/next',
  validate(nextOrderQuerySchema, 'query'),
  async (req: ComputerRequest, res: Response) => {
    const { waitSeconds } = validatedQuery(req, nextOrderQuerySchema)
    const aborted = new AbortController()
    res.on('close', () => aborted.abort())
    const order = await waitForNextOrder(req.computerUserId!, waitSeconds, aborted.signal)
    if (order && aborted.signal.aborted) {
      await releaseOrder(order.id)
      return
    }
    if (aborted.signal.aborted) return
    if (order) {
      logger.info({ userId: req.computerUserId, orderId: order.id }, 'computer order picked up')
    }
    res.json({ data: order ? toOrderView(order) : null })
  },
)

computerOrdersRouter.post(
  '/:id/result',
  validate(orderParamsSchema, 'params'),
  validate(finishOrderSchema),
  async (req: ComputerRequest, res: Response) => {
    const outcome = await finishOrder(req.computerUserId!, req.params.id as string, req.body)
    if (outcome === 'not_found') {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Order not found' } })
      return
    }
    if (outcome === 'not_working') {
      res.status(409).json({
        error: { code: 'NOT_WORKING', message: 'Order is not being worked on' },
      })
      return
    }
    logger.info(
      { userId: req.computerUserId, orderId: req.params.id, status: req.body.status },
      'computer order finished',
    )
    res.json({ data: { ok: true } })
  },
)
