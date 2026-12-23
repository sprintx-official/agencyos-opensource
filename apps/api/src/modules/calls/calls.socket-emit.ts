import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket/index'

export function safeEmit(
  conversationId: string,
  event: string,
  payload: unknown,
  logContext: Record<string, unknown>,
  failureMessage: string,
): void {
  try {
    getIO().to(`conversation:${conversationId}`).emit(event, payload)
  } catch (err) {
    logger.warn({ err, ...logContext }, failureMessage)
  }
}
