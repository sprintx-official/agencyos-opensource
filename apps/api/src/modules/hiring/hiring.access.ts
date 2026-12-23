import { type Response } from 'express'
import { type AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { BD_ROLES } from '@agencyos/types'
import { HiringError } from './hiring.service'

export const requireManager = requireRole('OWNER', 'HR')
export const requireTeam = requireRole('OWNER', 'HR', ...BD_ROLES, 'BUILDER')

export function viewerOf(req: AuthRequest): { userId: string; role: string } {
  return { userId: req.user!.userId, role: req.user!.role }
}

export function handleHiringError(err: unknown, res: Response): boolean {
  if (err instanceof HiringError) {
    const status = err.code === 'NOT_FOUND' ? 404 : err.code === 'CONFLICT' ? 409 : 400
    res.status(status).json({ error: { code: err.code, message: err.message } })
    return true
  }
  return false
}
