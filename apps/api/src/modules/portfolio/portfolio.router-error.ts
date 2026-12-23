import type { Response } from 'express'
import { logger } from '../../shared/lib/logger'
import { PortfolioServiceError } from './portfolio.service'

export function handlePortfolioError(error: unknown, response: Response, operation: string) {
  if (error instanceof PortfolioServiceError) {
    const status = error.code === 'NOT_FOUND' ? 404 : error.code === 'CONFLICT' ? 409 : 400
    response.status(status).json({ error: { code: error.code, message: error.message } })
    return
  }
  logger.error({ err: error }, `portfolio ${operation} failed`)
  response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Request failed' } })
}
