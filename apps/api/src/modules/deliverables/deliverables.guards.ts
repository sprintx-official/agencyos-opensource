import type { NextFunction, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { notFound } from '../../shared/lib/http-error'
import { findProjectForRole } from '../projects/projects.service'

export function requireProjectAccess(
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
  projectId: string,
) {
  findProjectForRole(projectId, req.user!.userId, req.user!.role).then(
    (project) => next(project ? undefined : notFound('Project not found')),
    next,
  )
}
