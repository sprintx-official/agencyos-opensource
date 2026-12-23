import { Request, Response, NextFunction } from 'express'
import multer from 'multer'
import { logger } from '../lib/logger'
import { HttpError } from '../lib/http-error'

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({
      error: { code: 'FILE_TOO_LARGE', message: 'File exceeds the 100 MB size limit' },
    })
    return
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } })
    return
  }
  const status =
    (err as Error & { status?: number; statusCode?: number }).status ??
    (err as Error & { statusCode?: number }).statusCode
  if (status && status >= 400 && status < 500) {
    logger.warn({ err }, 'client request error')
    res.status(status).json({ error: { code: 'BAD_REQUEST', message: err.message } })
    return
  }
  logger.error(err)
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message:
        process.env.NODE_ENV === 'development' ? err.message : 'An unexpected error occurred',
    },
  })
}
