import { Router, type Request } from 'express'
import { logger } from '../../shared/lib/logger'
import { githubWebhookErrorStatus, handleGitHubWebhook } from './github-webhook.service'

type RawBodyRequest = Request & { rawBody?: Buffer }

export const githubWebhookRouter = Router()

githubWebhookRouter.post('/', async (req: RawBodyRequest, res) => {
  const signature = req.header('x-hub-signature-256')
  if (!Buffer.isBuffer(req.rawBody) || !signature) {
    res.status(400).json({ error: { code: 'INVALID_WEBHOOK', message: 'Missing signature' } })
    return
  }
  try {
    await handleGitHubWebhook(req.rawBody, signature, {
      event: req.header('x-github-event') ?? '',
      deliveryId: req.header('x-github-delivery') ?? '',
    })
    res.status(204).end()
  } catch (error) {
    const status = githubWebhookErrorStatus(error)
    if (status === 401) {
      res.status(401).json({ error: { code: 'INVALID_WEBHOOK', message: 'Invalid signature' } })
      return
    }
    logger.error(
      {
        err: error,
        event: req.header('x-github-event'),
        deliveryId: req.header('x-github-delivery'),
      },
      'GitHub webhook processing failed',
    )
    res
      .status(503)
      .json({ error: { code: 'GITHUB_WEBHOOK_FAILED', message: 'Webhook processing failed' } })
  }
})
