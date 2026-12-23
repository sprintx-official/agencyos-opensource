import type { Response } from 'express'
import { logger } from '../../shared/lib/logger'
import { CallsAuthError, CallsNotFoundError } from './calls.service'

export function handleHuddleError(
  err: unknown,
  res: Response,
  logMessage: string,
  internalMessage: string,
): void {
  if (err instanceof CallsAuthError) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: err.message } })
    return
  }
  if (err instanceof CallsNotFoundError) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: err.message } })
    return
  }
  logger.error({ err }, logMessage)
  res.status(500).json({ error: { code: 'INTERNAL', message: internalMessage } })
}
