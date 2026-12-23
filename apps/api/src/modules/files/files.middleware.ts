import type { NextFunction, Response } from 'express'
import type { ClientGateRequest } from '../../shared/middleware/client-gate'
import { canAccessFile, canManageFile } from './files.access.service'

export async function requireFileAccess(
  req: ClientGateRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { allowed } = await canAccessFile(
    req.user!.userId,
    req.params.id as string,
    req.user!.role,
    req.clientProjectIds,
  )
  if (!allowed) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'File not found' } })
    return
  }
  next()
}

export function requireFileManager(message: string) {
  return async (req: ClientGateRequest, res: Response, next: NextFunction): Promise<void> => {
    const canManage = await canManageFile(req.user!.userId, req.params.id as string, req.user!.role)
    if (!canManage) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message } })
      return
    }
    next()
  }
}
